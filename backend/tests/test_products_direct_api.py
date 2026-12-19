import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_products_post_and_put_direct(client: AsyncClient, mint_jwt_token):
    # Mint token with merchant catalog permissions
    admin_token = mint_jwt_token(
        is_platform_user=True,
        permissions=["platform.*", "catalog.*"],
    )
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. First ensure a category exists
    cat_resp = await client.post(
        "/api/v1/platform/catalog/categories",
        json={
            "name": "Men Kurta & Silk",
            "slug": "men-kurta-silk",
            "description": "Traditional royal menswear",
        },
        headers=headers,
    )
    assert cat_resp.status_code == 201, f"Failed to create category: {cat_resp.text}"
    cat_id = cat_resp.json()["id"]

    # 2. Test POST /api/v1/products with camelCase payload as sent by frontend
    payload = {
        "name": "Bidar Heritage Linen Kurta",
        "slug": "bidar-heritage-linen-kurta-test",
        "description": "Handcrafted premium linen kurta made in Bidar workshop.",
        "categoryId": cat_id,
        "basePrice": 2499.00,
        "isPublished": True,
        "images": [
            {
                "url": "https://images.unsplash.com/photo-1596755094514-f87e34085b2c",
                "altText": "Linen Kurta Front",
                "displayOrder": 1,
                "isPrimary": True,
            }
        ],
    }

    resp = await client.post("/api/v1/products", json=payload, headers=headers)
    assert resp.status_code == 201, f"Expected 201 Created but got {resp.status_code}: {resp.text}"
    data = resp.json()
    assert data["name"] == "Bidar Heritage Linen Kurta"
    assert "id" in data
    product_id = data["id"]

    # 3. Test GET /api/v1/products
    get_resp = await client.get("/api/v1/products")
    assert get_resp.status_code == 200
    products_list = get_resp.json()
    assert isinstance(products_list, list)
    assert any(p["id"] == product_id for p in products_list)

    # 4. Test PUT /api/v1/products/{product_id}
    update_payload = {
        "name": "Bidar Heritage Linen Kurta - Updated",
        "basePrice": 2799.00,
    }
    put_resp = await client.put(f"/api/v1/products/{product_id}", json=update_payload, headers=headers)
    assert put_resp.status_code == 200
    updated_data = put_resp.json()
    assert updated_data["name"] == "Bidar Heritage Linen Kurta - Updated"

    # 5. Test DELETE /api/v1/products/{product_id}
    del_resp = await client.delete(f"/api/v1/products/{product_id}", headers=headers)
    assert del_resp.status_code == 204


@pytest.mark.asyncio
async def test_product_stock_sync_and_permanent_delete_with_r2_and_orders(
    client: AsyncClient, mint_jwt_token, monkeypatch
):
    from uuid import UUID

    from sqlalchemy import select

    from app.core.passwords import hash_password
    from app.core.storage import storage
    from app.db.session import AsyncSessionLocal
    from app.modules.catalog.models import Product, ProductImage, ProductVariant
    from app.modules.identity.models import User
    from app.modules.orders.models import Order, OrderItem
    from app.modules.platform.models import Store, Tenant

    async with AsyncSessionLocal() as db:
        tenant = Tenant(
            name="Bagodi Stock Test Tenant",
            slug="bagodi-stock-test",
            status="active",
            legal_name="Bagodi Test Private Limited",
            contact_email="stock@bagodi.in",
            contact_phone="+919876500099",
        )
        db.add(tenant)
        await db.flush()

        store = Store(
            tenant_id=tenant.id,
            name="Bidar Store",
            code="BDR-TEST-01",
            status="active",
            address_line="Main Market",
            city="Bidar",
            state="Karnataka",
            postal_code="585401",
        )
        customer = User(
            email="stockbuyer@bagodi.in",
            phone_e164="+919876500088",
            display_name="Stock Buyer",
            password_hash=hash_password("Pass1234!"),
            is_platform_user=False,
            status="active",
        )
        db.add_all([store, customer])
        await db.commit()
        tenant_id = tenant.id
        store_id = store.id
        customer_id = customer.id

    admin_token = mint_jwt_token(
        is_platform_user=True,
        tenant_id=tenant_id,
        permissions=["platform.*", "catalog.*"],
    )
    headers_a = {"Authorization": f"Bearer {admin_token}"}

    cat_resp = await client.post(
        "/api/v1/platform/catalog/categories",
        json={"name": "Arrow Formals", "slug": "arrow-formals"},
        headers=headers_a,
    )
    assert cat_resp.status_code == 201
    cat_id = cat_resp.json()["id"]

    r2_key_url = "https://assets.bagodi.in/products/test-shirt-delete.jpg"
    deleted_r2_urls: list[str] = []
    monkeypatch.setattr(
        storage,
        "delete_by_url",
        lambda url: deleted_r2_urls.append(url) or True,
    )

    # 1. Create product with S=0 (Out of stock) and M=4
    create_resp = await client.post(
        "/api/v1/products",
        json={
            "name": "Arrow Tailored Shirt",
            "slug": "arrow-tailored-shirt-stock-test",
            "description": "Tailored formal shirt with explicit per-size inventory.",
            "categoryId": cat_id,
            "basePrice": 2199,
            "initialStock": 0,
            "variants": [
                {
                    "name": "Arrow Tailored Shirt - S",
                    "size": "S",
                    "color": "White",
                    "mrp": 2199,
                    "sellingPrice": 2199,
                    "initialStock": 0,
                    "status": "active",
                },
                {
                    "name": "Arrow Tailored Shirt - M",
                    "size": "M",
                    "color": "White",
                    "mrp": 2199,
                    "sellingPrice": 2199,
                    "initialStock": 4,
                    "status": "active",
                },
            ],
            "images": [
                {
                    "url": r2_key_url,
                    "altText": "Arrow Shirt",
                    "displayOrder": 1,
                    "isPrimary": True,
                }
            ],
        },
        headers=headers_a,
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    product_id = UUID(created["id"])
    stock_by_size = {v["size"]: v["availableStock"] for v in created["variants"]}
    assert stock_by_size == {"S": 0, "M": 4}

    # 2. Update metadata (slug, brandId, fabricDetails, careInstructions, basePrice) & variant stocks via PUT
    brand_resp = await client.post(
        "/api/v1/platform/catalog/brands",
        json={"name": "Arrow Studio", "slug": "arrow-studio"},
        headers=headers_a,
    )
    assert brand_resp.status_code == 201
    brand_id = brand_resp.json()["id"]

    var_s_id = next(v["id"] for v in created["variants"] if v["size"] == "S")
    var_m_id = next(v["id"] for v in created["variants"] if v["size"] == "M")
    put_resp = await client.put(
        f"/api/v1/products/{product_id}",
        json={
            "name": "Arrow Tailored Formal Shirt",
            "slug": "arrow-tailored-formal-shirt",
            "brandId": brand_id,
            "basePrice": 2499,
            "fabricDetails": "100% Giza Cotton",
            "careInstructions": "Machine wash gentle",
            "variantStocks": [
                {"variantId": var_s_id, "quantity": 3},
                {"variantId": var_m_id, "quantity": 0},
            ],
        },
        headers=headers_a,
    )
    assert put_resp.status_code == 200, put_resp.text
    put_body = put_resp.json()
    assert put_body["name"] == "Arrow Tailored Formal Shirt"
    assert put_body["slug"] == "arrow-tailored-formal-shirt"
    assert put_body["brandId"] == brand_id
    assert put_body["fabricDetails"] == "100% Giza Cotton"
    assert put_body["careInstructions"] == "Machine wash gentle"
    assert put_body["basePrice"] == 2499.0
    updated_stock_by_size = {v["size"]: v["availableStock"] for v in put_body["variants"]}
    assert updated_stock_by_size == {"S": 3, "M": 0}

    # Add and delete a variant on existing product
    add_var_resp = await client.post(
        "/api/v1/variants",
        json={
            "productId": str(product_id),
            "size": "L",
            "colorName": "White",
            "mrp": 2499,
            "sellingPrice": 2499,
            "initialStock": 2,
        },
        headers=headers_a,
    )
    assert add_var_resp.status_code == 201, add_var_resp.text
    var_l_id = add_var_resp.json()["id"]
    del_var_resp = await client.delete(f"/api/v1/variants/{var_l_id}", headers=headers_a)
    assert del_var_resp.status_code == 204, del_var_resp.text

    # 3. Record an order referencing variant S, then verify permanent delete still deletes DB + R2 cleanly
    async with AsyncSessionLocal() as db:
        order = Order(
            tenant_id=tenant_id,
            store_id=store_id,
            customer_id=customer_id,
            order_number="ORD-DEL-TEST-001",
            status="CONFIRMED",
            payment_status="captured",
            payment_method="online",
            fulfillment_status="unfulfilled",
            currency="INR",
            subtotal=2199,
            discount_amount=0,
            shipping_fee=0,
            total_amount=2199,
            customer_name="Test Buyer",
            customer_phone="+919876543210",
            shipping_address={"full_name": "Test Buyer", "city": "Bidar", "postal_code": "585401"},
        )
        db.add(order)
        await db.flush()
        order_item = OrderItem(
            tenant_id=tenant_id,
            order_id=order.id,
            variant_id=UUID(var_s_id),
            sku=next(v["sku"] for v in created["variants"] if v["size"] == "S"),
            product_name="Arrow Tailored Shirt",
            variant_name="Arrow Tailored Shirt - S",
            quantity=1,
            unit_price=2199,
            total_price=2199,
        )
        db.add(order_item)
        await db.commit()
        order_item_id = order_item.id

    del_resp = await client.delete(f"/api/v1/products/{product_id}", headers=headers_a)
    assert del_resp.status_code == 204, del_resp.text

    async with AsyncSessionLocal() as db:
        assert (await db.execute(select(Product).where(Product.id == product_id))).scalar_one_or_none() is None
        assert (await db.execute(select(ProductVariant).where(ProductVariant.product_id == product_id))).scalars().all() == []
        assert (await db.execute(select(ProductImage).where(ProductImage.product_id == product_id))).scalars().all() == []
        assert deleted_r2_urls == [r2_key_url]
        refreshed_item = (await db.execute(select(OrderItem).where(OrderItem.id == order_item_id))).scalar_one()
        assert refreshed_item.variant_id is None
        assert refreshed_item.product_name == "Arrow Tailored Shirt"

    # 4. Verify DELETE /media guards referenced assets and deletes unreferenced R2 assets + sync-cleanup prunes orphans
    kept_key = "products/kept-live.jpg"
    orphan_key = "products/orphan-stale.jpg"
    deleted_keys: list[str] = []
    monkeypatch.setattr(storage, "list_object_keys", lambda prefix="products/": [kept_key, orphan_key])
    monkeypatch.setattr(storage, "delete_file", lambda key: deleted_keys.append(key) or True)

    prod2_resp = await client.post(
        "/api/v1/products",
        json={
            "name": "Kept Silk Shirt",
            "categoryId": cat_id,
            "basePrice": 2999.00,
            "isPublished": True,
            "images": [
                {
                    "url": f"https://assets.bagodi.in/{kept_key}",
                    "altText": "Kept Front",
                    "displayOrder": 1,
                    "isPrimary": True,
                }
            ],
        },
        headers=headers_a,
    )
    assert prod2_resp.status_code == 201, prod2_resp.text

    del_kept_resp = await client.delete(
        "/api/v1/media",
        params={"url": f"https://assets.bagodi.in/{kept_key}"},
        headers=headers_a,
    )
    assert del_kept_resp.status_code == 200
    assert del_kept_resp.json()["deleted"] is False
    assert del_kept_resp.json()["reason"] == "still_referenced_in_db"

    del_orphan_resp = await client.delete(
        "/api/v1/media",
        params={"url": f"https://assets.bagodi.in/{orphan_key}"},
        headers=headers_a,
    )
    assert del_orphan_resp.status_code == 200
    assert del_orphan_resp.json() == {"deleted": True, "key": orphan_key}
    assert deleted_keys == [orphan_key]

    deleted_keys.clear()
    sync_resp = await client.post("/api/v1/media/sync-cleanup", headers=headers_a)
    assert sync_resp.status_code == 200
    assert sync_resp.json() == {
        "dbImageCount": 1,
        "r2BeforeCount": 2,
        "orphansDeleted": 1,
        "r2AfterCount": 1,
    }
    assert deleted_keys == [orphan_key]
