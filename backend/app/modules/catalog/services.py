import random
import re
import time
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.storage import storage
from app.modules.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from app.modules.catalog.schemas import (
    BrandCreate,
    CategoryCreate,
    CategoryUpdate,
    ProductCreate,
    ProductImageCreate,
    ProductUpdate,
    ProductVariantCreate,
    ProductVariantUpdate,
    VariantStockUpdate,
)
from app.modules.inventory.models import StockBalance
from app.modules.inventory.services import InventoryService
from app.modules.platform.models import Store


class CategoryService:
    @staticmethod
    async def create_category(
        db: AsyncSession, data: CategoryCreate, tenant_id: UUID | None = None
    ) -> Category:
        query = select(Category).where(Category.slug == data.slug)
        if tenant_id:
            query = query.where(Category.tenant_id == tenant_id)
        else:
            query = query.where(Category.tenant_id.is_(None))

        existing = (await db.execute(query)).scalar_one_or_none()
        if existing:
            scope = f"merchant {tenant_id}" if tenant_id else "global catalog"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "CATEGORY_SLUG_EXISTS",
                    "message": f"Category slug '{data.slug}' already exists in {scope}.",
                },
            )

        if data.parent_id:
            parent_stmt = select(Category).where(Category.id == data.parent_id)
            parent = (await db.execute(parent_stmt)).scalar_one_or_none()
            if not parent:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={
                        "code": "PARENT_CATEGORY_NOT_FOUND",
                        "message": "Parent category not found.",
                    },
                )

        category = Category(
            tenant_id=tenant_id,
            parent_id=data.parent_id,
            name=data.name,
            slug=data.slug,
            description=data.description,
            sort_order=data.sort_order,
            is_active=data.is_active,
        )
        db.add(category)
        await db.commit()
        await db.refresh(category)
        return category

    @staticmethod
    async def list_categories(
        db: AsyncSession, tenant_id: UUID | None = None, active_only: bool = False
    ) -> list[Category]:
        query = select(Category)
        if tenant_id:
            query = query.where(or_(Category.tenant_id.is_(None), Category.tenant_id == tenant_id))

        if active_only:
            query = query.where(Category.is_active.is_(True))

        query = query.order_by(Category.sort_order.asc(), Category.name.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_category_by_id(
        db: AsyncSession, category_id: UUID, tenant_id: UUID | None = None
    ) -> Category:
        stmt = select(Category).where(Category.id == category_id)
        category = (await db.execute(stmt)).scalar_one_or_none()
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "CATEGORY_NOT_FOUND", "message": "Category not found."},
            )

        if category.tenant_id and category.tenant_id != tenant_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "CATEGORY_NOT_FOUND", "message": "Category not found."},
            )

        return category

    @staticmethod
    async def update_category(
        db: AsyncSession, category_id: UUID, data: CategoryUpdate, tenant_id: UUID | None = None
    ) -> Category:
        category = await CategoryService.get_category_by_id(db, category_id, tenant_id)
        if category.tenant_id is None and tenant_id is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "CANNOT_MODIFY_GLOBAL_CATEGORY",
                    "message": "Merchants cannot modify platform master categories.",
                },
            )

        if data.name is not None:
            category.name = data.name
        if data.parent_id is not None:
            category.parent_id = data.parent_id
        if data.description is not None:
            category.description = data.description
        if data.sort_order is not None:
            category.sort_order = data.sort_order
        if data.is_active is not None:
            category.is_active = data.is_active

        await db.commit()
        await db.refresh(category)
        return category


class BrandService:
    @staticmethod
    async def create_brand(
        db: AsyncSession, data: BrandCreate, tenant_id: UUID | None = None
    ) -> Brand:
        query = select(Brand).where(Brand.slug == data.slug)
        if tenant_id:
            query = query.where(Brand.tenant_id == tenant_id)
        else:
            query = query.where(Brand.tenant_id.is_(None))

        existing = (await db.execute(query)).scalar_one_or_none()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "BRAND_SLUG_EXISTS",
                    "message": f"Brand slug '{data.slug}' already exists.",
                },
            )

        brand = Brand(
            tenant_id=tenant_id,
            name=data.name,
            slug=data.slug,
            description=data.description,
            is_active=data.is_active,
        )
        db.add(brand)
        await db.commit()
        await db.refresh(brand)
        return brand

    @staticmethod
    async def list_brands(
        db: AsyncSession, tenant_id: UUID | None = None, active_only: bool = False
    ) -> list[Brand]:
        query = select(Brand)
        if tenant_id:
            query = query.where(or_(Brand.tenant_id.is_(None), Brand.tenant_id == tenant_id))
        else:
            query = query.where(Brand.tenant_id.is_(None))

        if active_only:
            query = query.where(Brand.is_active.is_(True))

        query = query.order_by(Brand.name.asc())
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_brand_by_id(
        db: AsyncSession, brand_id: UUID, tenant_id: UUID | None = None
    ) -> Brand:
        stmt = select(Brand).where(Brand.id == brand_id)
        brand = (await db.execute(stmt)).scalar_one_or_none()
        if not brand:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "BRAND_NOT_FOUND", "message": "Brand not found."},
            )
        if brand.tenant_id and brand.tenant_id != tenant_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "BRAND_NOT_FOUND", "message": "Brand not found."},
            )
        return brand


class ProductService:
    @staticmethod
    async def _attach_stock_balances(db: AsyncSession, products: list[Product]) -> None:
        """Attaches real-time available stock quantities to all product variants from stock balances."""
        variant_ids = [v.id for p in products for v in (p.variants or [])]
        if not variant_ids:
            return
        stmt = (
            select(StockBalance.variant_id, func.coalesce(func.sum(StockBalance.available_qty), 0))
            .where(StockBalance.variant_id.in_(variant_ids))
            .group_by(StockBalance.variant_id)
        )
        result = await db.execute(stmt)
        stock_map = {row[0]: int(row[1]) for row in result.all()}
        for p in products:
            for v in (p.variants or []):
                v.available_qty = stock_map.get(v.id, 0)

    @staticmethod
    async def create_product(db: AsyncSession, tenant_id: UUID, data: ProductCreate) -> Product:
        # 1. Resolve product slug (auto-generate if omitted or empty)
        product_slug = data.slug.strip() if data.slug and data.slug.strip() else None
        if not product_slug:
            base_slug = re.sub(r"[^a-z0-9]+", "-", data.name.lower()).strip("-")
            product_slug = base_slug or "apparel"
            slug_stmt = select(Product).where(Product.tenant_id == tenant_id, Product.slug == product_slug)
            if (await db.execute(slug_stmt)).scalar_one_or_none():
                product_slug = f"{product_slug[:120]}-{uuid4().hex[:6]}"
        else:
            slug_stmt = select(Product).where(Product.tenant_id == tenant_id, Product.slug == product_slug)
            if (await db.execute(slug_stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "PRODUCT_SLUG_EXISTS",
                        "message": f"Product slug '{product_slug}' already exists for this merchant.",
                    },
                )

        # 2. Verify category exists and is accessible
        await CategoryService.get_category_by_id(db, data.category_id, tenant_id)

        # 3. If brand provided, verify brand exists
        if data.brand_id:
            await BrandService.get_brand_by_id(db, data.brand_id, tenant_id)

        # 4. Resolve SKU & barcode for variants (auto-generate if omitted)
        for variant_data in data.variants:
            if not variant_data.sku or not variant_data.sku.strip():
                clean_size = re.sub(r"[^A-Za-z0-9]", "", variant_data.size or "FREE").upper()
                clean_slug = re.sub(r"[^A-Za-z0-9]", "", product_slug)[:8].upper()
                variant_data.sku = f"BGD-{clean_slug}-{clean_size}-{uuid4().hex[:4].upper()}"

            if not variant_data.barcode or not variant_data.barcode.strip():
                variant_data.barcode = f"890{int(time.time()) % 1000000:06d}{random.randint(100, 999):03d}"

            sku_stmt = select(ProductVariant).where(
                ProductVariant.tenant_id == tenant_id, ProductVariant.sku == variant_data.sku
            )
            existing_sku = (await db.execute(sku_stmt)).scalar_one_or_none()
            if existing_sku:
                variant_data.sku = f"{variant_data.sku}-{uuid4().hex[:3].upper()}"

            if variant_data.barcode:
                barcode_stmt = select(ProductVariant).where(
                    ProductVariant.tenant_id == tenant_id,
                    ProductVariant.barcode == variant_data.barcode,
                )
                existing_barcode = (await db.execute(barcode_stmt)).scalar_one_or_none()
                if existing_barcode:
                    variant_data.barcode = f"890{int(time.time() * 1000) % 1000000000:09d}"

        # 5. Create base product
        product = Product(
            tenant_id=tenant_id,
            category_id=data.category_id,
            brand_id=data.brand_id,
            name=data.name,
            slug=product_slug,
            description=data.description,
            fabric_details=data.fabric_details,
            care_instructions=data.care_instructions,
            status=data.status,
            is_published=data.is_published,
        )
        db.add(product)
        await db.flush()

        # 6. Resolve active store for initial stock ledger/balance initialization
        store_stmt = (
            select(Store)
            .where(Store.tenant_id == tenant_id, Store.status == "active")
            .order_by(Store.code.asc())
        )
        default_store = (await db.execute(store_stmt)).scalars().first()
        if not default_store:
            default_store = (
                await db.execute(select(Store).where(Store.tenant_id == tenant_id))
            ).scalars().first()

        # 7. Add variants and post initial stock movements (or initialize zero balance row)
        for v in data.variants:
            variant = ProductVariant(
                tenant_id=tenant_id,
                product_id=product.id,
                sku=v.sku,
                barcode=v.barcode,
                name=v.name,
                size=v.size,
                color=v.color,
                attributes=v.attributes,
                mrp=v.mrp,
                base_price=v.base_price,
                status=v.status,
            )
            db.add(variant)
            await db.flush()

            init_stock = max(0, int(getattr(v, "initial_stock", 0) or 0))
            if default_store:
                if init_stock > 0:
                    await InventoryService.post_movement(
                        db=db,
                        tenant_id=tenant_id,
                        store_id=default_store.id,
                        variant_id=variant.id,
                        movement_type="PURCHASE_RECEIPT",
                        from_account="EXTERNAL_VENDOR",
                        to_account="STORE_ON_HAND",
                        quantity=init_stock,
                        on_hand_delta=init_stock,
                        reference_type="INITIAL_STOCK",
                        reference_id=f"INIT-{variant.sku}",
                        notes=f"Initial stock for size {variant.size or 'Standard'}",
                    )
                else:
                    await InventoryService.get_or_create_balance_for_update(
                        db, tenant_id=tenant_id, store_id=default_store.id, variant_id=variant.id
                    )

        # 8. Add images (clean base64 into Cloudflare R2 URLs)
        for img in data.images:
            clean_url = storage.upload_base64_data_url(img.url, folder="products")
            image = ProductImage(
                tenant_id=tenant_id,
                product_id=product.id,
                variant_id=img.variant_id,
                url=clean_url,
                alt_text=img.alt_text,
                sort_order=img.sort_order,
                is_primary=img.is_primary,
            )
            db.add(image)

        await db.commit()
        return await ProductService.get_merchant_product(db, tenant_id, product.id)

    @staticmethod
    async def get_merchant_product(db: AsyncSession, tenant_id: UUID, product_id: UUID) -> Product:
        stmt = (
            select(Product)
            .where(Product.tenant_id == tenant_id, Product.id == product_id)
            .options(
                selectinload(Product.variants),
                selectinload(Product.images),
                selectinload(Product.category),
                selectinload(Product.brand),
            )
        )
        product = (await db.execute(stmt)).scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "PRODUCT_NOT_FOUND",
                    "message": "Product not found for this merchant.",
                },
            )
        await ProductService._attach_stock_balances(db, [product])
        return product

    @staticmethod
    async def list_merchant_products(
        db: AsyncSession,
        tenant_id: UUID,
        category_id: UUID | None = None,
        status_filter: str | None = None,
        skip: int = 0,
        limit: int = 50,
    ) -> list[Product]:
        stmt = (
            select(Product)
            .where(Product.tenant_id == tenant_id)
            .options(
                selectinload(Product.variants),
                selectinload(Product.images),
                selectinload(Product.category),
                selectinload(Product.brand),
            )
        )
        if category_id:
            stmt = stmt.where(Product.category_id == category_id)
        if status_filter:
            stmt = stmt.where(Product.status == status_filter)

        stmt = stmt.order_by(Product.created_at.desc()).offset(skip).limit(limit)
        result = await db.execute(stmt)
        products = list(result.scalars().all())
        await ProductService._attach_stock_balances(db, products)
        return products

    @staticmethod
    async def sync_variant_stocks(
        db: AsyncSession,
        tenant_id: UUID,
        product: Product,
        variant_stocks: list[VariantStockUpdate] | None,
    ) -> None:
        """Reconcile product variant stock levels to exact available quantities."""
        if not variant_stocks:
            return

        store = (
            await db.execute(
                select(Store)
                .where(Store.tenant_id == tenant_id, Store.status == "active")
                .order_by(Store.code.asc())
            )
        ).scalars().first()
        if not store:
            store = (
                await db.execute(select(Store).where(Store.tenant_id == tenant_id))
            ).scalars().first()
        if not store:
            return

        product_variant_ids = {v.id for v in (product.variants or [])}
        if not product_variant_ids:
            v_stmt = select(ProductVariant.id).where(ProductVariant.product_id == product.id)
            product_variant_ids = set((await db.execute(v_stmt)).scalars().all())

        for entry in variant_stocks:
            if entry.variant_id not in product_variant_ids:
                continue
            balance = await InventoryService.get_or_create_balance_for_update(
                db, tenant_id=tenant_id, store_id=store.id, variant_id=entry.variant_id
            )
            target_avail = max(0, int(entry.quantity))
            delta = target_avail - balance.available_qty
            if delta == 0:
                continue
            await InventoryService.post_movement(
                db=db,
                tenant_id=tenant_id,
                store_id=store.id,
                variant_id=entry.variant_id,
                movement_type="STOCK_ADJUSTMENT",
                from_account="PHYSICAL_AUDIT_ADJUSTMENT" if delta < 0 else "AUDIT_SURPLUS",
                to_account="STORE_ON_HAND",
                quantity=abs(delta),
                on_hand_delta=delta,
                reference_type="PRODUCT_EDIT_STOCK_SYNC",
                reference_id=f"PROD-{product.id.hex[:8].upper()}",
                notes=f"Stock updated via garment editor to {target_avail} unit(s)",
            )

    @staticmethod
    async def apply_product_updates(
        db: AsyncSession, tenant_id: UUID, product: Product, data: ProductUpdate
    ) -> list[str]:
        """Apply metadata, slug, category/brand, price, image, and variant stock updates cleanly."""
        if data.category_id is not None:
            await CategoryService.get_category_by_id(db, data.category_id, tenant_id)
            product.category_id = data.category_id
        if data.brand_id is not None:
            await BrandService.get_brand_by_id(db, data.brand_id, tenant_id)
            product.brand_id = data.brand_id
        if data.name is not None:
            product.name = data.name
        if data.slug is not None and data.slug.strip():
            clean_slug = re.sub(r"[^a-z0-9-]+", "-", data.slug.strip().lower()).strip("-")
            if clean_slug and clean_slug != product.slug:
                dup_stmt = select(Product.id).where(
                    Product.tenant_id == product.tenant_id,
                    Product.slug == clean_slug,
                    Product.id != product.id,
                )
                if (await db.execute(dup_stmt)).scalar_one_or_none():
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail={
                            "code": "PRODUCT_SLUG_EXISTS",
                            "message": f"Product slug '{clean_slug}' already exists.",
                        },
                    )
                product.slug = clean_slug
        if data.description is not None:
            product.description = data.description
        if data.fabric_details is not None:
            product.fabric_details = data.fabric_details
        if data.care_instructions is not None:
            product.care_instructions = data.care_instructions
        if data.status is not None:
            product.status = data.status
        if data.is_published is not None:
            product.is_published = data.is_published

        if data.base_price is not None and product.variants:
            target_price = Decimal(str(data.base_price))
            for v in product.variants:
                v.base_price = target_price
                if v.mrp is None or v.mrp < target_price:
                    v.mrp = target_price

        removed_image_urls: list[str] = []
        if data.images is not None:
            old_urls = [img.url for img in list(product.images) if img.url]
            for img in list(product.images):
                await db.delete(img)
            new_urls: set[str] = set()
            for img_data in data.images:
                clean_url = storage.upload_base64_data_url(img_data.url, folder="products")
                if clean_url:
                    new_urls.add(clean_url)
                db.add(
                    ProductImage(
                        tenant_id=product.tenant_id,
                        product_id=product.id,
                        variant_id=img_data.variant_id,
                        url=clean_url,
                        alt_text=img_data.alt_text,
                        sort_order=img_data.sort_order,
                        is_primary=img_data.is_primary,
                    )
                )
            removed_image_urls = [u for u in dict.fromkeys(old_urls) if u not in new_urls]

        await ProductService.sync_variant_stocks(db, tenant_id, product, data.variant_stocks)
        return removed_image_urls

    @staticmethod
    async def _delete_unreferenced_r2_urls(db: AsyncSession, candidate_urls: list[str]) -> None:
        """Delete candidate R2 image URLs only if no remaining ProductImage row references them."""
        unique_urls = [u for u in dict.fromkeys(candidate_urls) if u]
        if not unique_urls:
            return
        still_used_stmt = select(ProductImage.url).where(ProductImage.url.in_(unique_urls))
        still_used = set((await db.execute(still_used_stmt)).scalars().all())
        for url in unique_urls:
            if url in still_used:
                continue
            storage.delete_by_url(url)

    @staticmethod
    async def update_merchant_product(
        db: AsyncSession, tenant_id: UUID, product_id: UUID, data: ProductUpdate
    ) -> Product:
        product = await ProductService.get_merchant_product(db, tenant_id, product_id)
        removed_image_urls = await ProductService.apply_product_updates(db, tenant_id, product, data)
        await db.commit()
        await ProductService._delete_unreferenced_r2_urls(db, removed_image_urls)
        return await ProductService.get_merchant_product(db, tenant_id, product.id)

    @staticmethod
    async def delete_product_permanently(db: AsyncSession, product: Product) -> None:
        """Permanently delete a product, its variants/inventory/cart/wishlist rows, and its R2 assets."""
        var_stmt = select(ProductVariant.id).where(ProductVariant.product_id == product.id)
        variant_ids = list((await db.execute(var_stmt)).scalars().all())

        # Gather all image URLs upfront before cascading DB delete
        img_cond = ProductImage.product_id == product.id
        if variant_ids:
            img_cond = or_(img_cond, ProductImage.variant_id.in_(variant_ids))
        img_stmt = select(ProductImage.url).where(img_cond)
        image_urls = list(dict.fromkeys(u for u in (await db.execute(img_stmt)).scalars().all() if u))

        from app.modules.orders.models import (
            CartItem,
            OrderItem,
            OrderReturnRequest,
            WishlistItem,
        )

        await db.execute(delete(WishlistItem).where(WishlistItem.product_id == product.id))

        if variant_ids:
            from app.modules.delivery.models import ShipmentItem
            from app.modules.inventory.models import (
                InventoryLedger,
                PurchaseOrderItem,
                StockBalance,
                StockReceiptItem,
                StoreTransferItem,
            )

            # Detach order/shipment/return history from deleted variant IDs while keeping snapshot text intact
            await db.execute(
                update(OrderReturnRequest)
                .where(OrderReturnRequest.requested_variant_id.in_(variant_ids))
                .values(requested_variant_id=None)
            )
            await db.execute(
                update(ShipmentItem)
                .where(ShipmentItem.variant_id.in_(variant_ids))
                .values(variant_id=None)
            )
            await db.execute(
                update(OrderItem)
                .where(OrderItem.variant_id.in_(variant_ids))
                .values(variant_id=None)
            )

            await db.execute(delete(CartItem).where(CartItem.variant_id.in_(variant_ids)))
            await db.execute(delete(InventoryLedger).where(InventoryLedger.variant_id.in_(variant_ids)))
            await db.execute(delete(StockBalance).where(StockBalance.variant_id.in_(variant_ids)))
            await db.execute(delete(PurchaseOrderItem).where(PurchaseOrderItem.variant_id.in_(variant_ids)))
            await db.execute(delete(StockReceiptItem).where(StockReceiptItem.variant_id.in_(variant_ids)))
            await db.execute(delete(StoreTransferItem).where(StoreTransferItem.variant_id.in_(variant_ids)))

        await db.execute(delete(ProductImage).where(img_cond))
        await db.execute(delete(ProductVariant).where(ProductVariant.product_id == product.id))
        await db.execute(delete(Product).where(Product.id == product.id))
        db.expire_all()
        await db.commit()

        # Delete R2 objects only after the database commit succeeds
        await ProductService._delete_unreferenced_r2_urls(db, image_urls)

    @staticmethod
    async def delete_merchant_product(
        db: AsyncSession, tenant_id: UUID, product_id: UUID
    ) -> None:
        product = await ProductService.get_merchant_product(db, tenant_id, product_id)
        await ProductService.delete_product_permanently(db, product)

    @staticmethod
    async def delete_variant_permanently(db: AsyncSession, variant: ProductVariant) -> None:
        """Delete a variant and clean up stock/cart/order-link/variant-image references safely."""
        from app.modules.delivery.models import ShipmentItem
        from app.modules.inventory.models import (
            InventoryLedger,
            PurchaseOrderItem,
            StockBalance,
            StockReceiptItem,
            StoreTransferItem,
        )
        from app.modules.orders.models import CartItem, OrderItem, OrderReturnRequest

        variant_img_urls = list(
            dict.fromkeys(
                u
                for u in (
                    await db.execute(
                        select(ProductImage.url).where(ProductImage.variant_id == variant.id)
                    )
                )
                .scalars()
                .all()
                if u
            )
        )

        await db.execute(
            update(OrderReturnRequest)
            .where(OrderReturnRequest.requested_variant_id == variant.id)
            .values(requested_variant_id=None)
        )
        await db.execute(
            update(ShipmentItem)
            .where(ShipmentItem.variant_id == variant.id)
            .values(variant_id=None)
        )
        await db.execute(
            update(OrderItem)
            .where(OrderItem.variant_id == variant.id)
            .values(variant_id=None)
        )
        await db.execute(delete(CartItem).where(CartItem.variant_id == variant.id))
        await db.execute(delete(InventoryLedger).where(InventoryLedger.variant_id == variant.id))
        await db.execute(delete(StockBalance).where(StockBalance.variant_id == variant.id))
        await db.execute(delete(PurchaseOrderItem).where(PurchaseOrderItem.variant_id == variant.id))
        await db.execute(delete(StockReceiptItem).where(StockReceiptItem.variant_id == variant.id))
        await db.execute(delete(StoreTransferItem).where(StoreTransferItem.variant_id == variant.id))
        await db.execute(delete(ProductImage).where(ProductImage.variant_id == variant.id))

        await db.execute(delete(ProductVariant).where(ProductVariant.id == variant.id))
        db.expire_all()
        await db.commit()
        await ProductService._delete_unreferenced_r2_urls(db, variant_img_urls)

    @staticmethod
    async def delete_variant(
        db: AsyncSession, tenant_id: UUID, variant_id: UUID
    ) -> None:
        stmt = select(ProductVariant).where(
            ProductVariant.id == variant_id, ProductVariant.tenant_id == tenant_id
        )
        variant = (await db.execute(stmt)).scalar_one_or_none()
        if not variant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "VARIANT_NOT_FOUND", "message": "Variant not found."},
            )
        await ProductService.delete_variant_permanently(db, variant)

    @staticmethod
    async def add_variant(
        db: AsyncSession, tenant_id: UUID, product_id: UUID, data: ProductVariantCreate
    ) -> ProductVariant:
        product = await ProductService.get_merchant_product(db, tenant_id, product_id)

        sku = data.sku.strip() if data.sku and data.sku.strip() else None
        if not sku:
            clean_size = re.sub(r"[^A-Za-z0-9]", "", data.size or "FREE").upper()
            clean_slug = re.sub(r"[^A-Za-z0-9]", "", product.slug)[:8].upper()
            sku = f"BGD-{clean_slug}-{clean_size}-{uuid4().hex[:4].upper()}"
        else:
            sku_stmt = select(ProductVariant).where(
                ProductVariant.tenant_id == tenant_id, ProductVariant.sku == sku
            )
            if (await db.execute(sku_stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "VARIANT_SKU_EXISTS",
                        "message": f"Variant SKU '{sku}' already exists for this merchant.",
                    },
                )

        barcode = data.barcode.strip() if data.barcode and data.barcode.strip() else None
        if not barcode:
            barcode = f"890{int(time.time()) % 1000000:06d}{random.randint(100, 999):03d}"
        else:
            barcode_stmt = select(ProductVariant).where(
                ProductVariant.tenant_id == tenant_id, ProductVariant.barcode == barcode
            )
            if (await db.execute(barcode_stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "VARIANT_BARCODE_EXISTS",
                        "message": f"Barcode '{barcode}' is already in use.",
                    },
                )

        variant = ProductVariant(
            tenant_id=tenant_id,
            product_id=product_id,
            sku=sku,
            barcode=barcode,
            name=data.name,
            size=data.size,
            color=data.color,
            attributes=data.attributes,
            mrp=data.mrp,
            base_price=data.base_price,
            status=data.status,
        )
        db.add(variant)
        await db.flush()

        init_stock = getattr(data, "initial_stock", 0)
        if init_stock > 0:
            store = (
                await db.execute(
                    select(Store)
                    .where(Store.tenant_id == tenant_id, Store.status == "active")
                    .order_by(Store.code.asc())
                )
            ).scalars().first()
            if not store:
                store = (
                    await db.execute(select(Store).where(Store.tenant_id == tenant_id))
                ).scalars().first()
            if store:
                await InventoryService.post_movement(
                    db=db,
                    tenant_id=tenant_id,
                    store_id=store.id,
                    variant_id=variant.id,
                    movement_type="PURCHASE_RECEIPT",
                    from_account="EXTERNAL_VENDOR",
                    to_account="STORE_ON_HAND",
                    quantity=init_stock,
                    on_hand_delta=init_stock,
                    reference_type="INITIAL_STOCK",
                    reference_id=f"INIT-{variant.sku}",
                    notes=f"Initial stock for size {variant.size or 'Standard'}",
                )

        await db.commit()
        await db.refresh(variant)
        variant.available_qty = init_stock
        return variant

    @staticmethod
    async def update_variant(
        db: AsyncSession, tenant_id: UUID, variant_id: UUID, data: ProductVariantUpdate
    ) -> ProductVariant:
        stmt = select(ProductVariant).where(
            ProductVariant.tenant_id == tenant_id, ProductVariant.id == variant_id
        )
        variant = (await db.execute(stmt)).scalar_one_or_none()
        if not variant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "VARIANT_NOT_FOUND",
                    "message": "Product variant not found for this merchant.",
                },
            )

        if data.barcode is not None and data.barcode != variant.barcode:
            barcode_stmt = select(ProductVariant).where(
                ProductVariant.tenant_id == tenant_id, ProductVariant.barcode == data.barcode
            )
            if (await db.execute(barcode_stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "VARIANT_BARCODE_EXISTS",
                        "message": f"Barcode '{data.barcode}' is already in use.",
                    },
                )
            variant.barcode = data.barcode

        if data.name is not None:
            variant.name = data.name
        if data.size is not None:
            variant.size = data.size
        if data.color is not None:
            variant.color = data.color
        if data.attributes is not None:
            variant.attributes = data.attributes
        if data.mrp is not None:
            variant.mrp = data.mrp
        if data.base_price is not None:
            variant.base_price = data.base_price
        if data.status is not None:
            variant.status = data.status

        await db.commit()
        await db.refresh(variant)
        stock_stmt = select(func.coalesce(func.sum(StockBalance.available_qty), 0)).where(
            StockBalance.variant_id == variant.id
        )
        stock_qty = (await db.execute(stock_stmt)).scalar() or 0
        variant.available_qty = int(stock_qty)
        return variant

    @staticmethod
    async def add_image(
        db: AsyncSession, tenant_id: UUID, product_id: UUID, data: ProductImageCreate
    ) -> ProductImage:
        await ProductService.get_merchant_product(db, tenant_id, product_id)
        clean_url = storage.upload_base64_data_url(data.url, folder="products")
        image = ProductImage(
            tenant_id=tenant_id,
            product_id=product_id,
            variant_id=data.variant_id,
            url=clean_url,
            alt_text=data.alt_text,
            sort_order=data.sort_order,
            is_primary=data.is_primary,
        )
        db.add(image)
        await db.commit()
        await db.refresh(image)
        return image

    @staticmethod
    async def list_public_products(
        db: AsyncSession,
        tenant_id: UUID | None = None,
        category_id: UUID | None = None,
        brand_id: UUID | None = None,
        search: str | None = None,
        skip: int = 0,
        limit: int = 50,
        status_filter: str | None = "active",
        is_published: bool | None = True,
    ) -> list[Product]:
        stmt = (
            select(Product)
            .options(
                selectinload(Product.variants),
                selectinload(Product.images),
                selectinload(Product.category),
                selectinload(Product.brand),
            )
        )
        if status_filter and status_filter.lower() != "all":
            stmt = stmt.where(Product.status == status_filter)
        if is_published is not None:
            stmt = stmt.where(Product.is_published.is_(is_published))
        if tenant_id:
            stmt = stmt.where(Product.tenant_id == tenant_id)
        if category_id:
            stmt = stmt.where(Product.category_id == category_id)
        if brand_id:
            stmt = stmt.where(Product.brand_id == brand_id)
        if search:
            stmt = stmt.where(Product.name.ilike(f"%{search.strip()}%"))

        stmt = stmt.order_by(Product.created_at.desc()).offset(skip).limit(limit)
        result = await db.execute(stmt)
        products = list(result.scalars().all())
        await ProductService._attach_stock_balances(db, products)
        return products

    @staticmethod
    async def get_public_product_by_slug(
        db: AsyncSession, slug: str, tenant_id: UUID | None = None
    ) -> Product:
        is_uuid = False
        parsed_uuid = None
        try:
            parsed_uuid = UUID(slug)
            is_uuid = True
        except (ValueError, TypeError):
            pass

        match_cond = or_(Product.id == parsed_uuid, Product.slug == slug) if is_uuid else (Product.slug == slug)

        stmt = (
            select(Product)
            .where(
                match_cond,
                Product.status == "active",
                Product.is_published.is_(True),
            )
            .options(
                selectinload(Product.variants),
                selectinload(Product.images),
                selectinload(Product.category),
                selectinload(Product.brand),
            )
        )
        if tenant_id:
            stmt = stmt.where(Product.tenant_id == tenant_id)

        product = (await db.execute(stmt)).scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "PRODUCT_NOT_FOUND", "message": "Product is not available."},
            )
        await ProductService._attach_stock_balances(db, [product])
        return product

    @staticmethod
    async def lookup_by_barcode(
        db: AsyncSession, tenant_id: UUID, barcode: str
    ) -> tuple[ProductVariant, Product]:
        stmt = (
            select(ProductVariant)
            .where(ProductVariant.tenant_id == tenant_id, ProductVariant.barcode == barcode)
            .options(
                selectinload(ProductVariant.product).selectinload(Product.images),
                selectinload(ProductVariant.product).selectinload(Product.variants),
            )
        )
        variant = (await db.execute(stmt)).scalar_one_or_none()
        if not variant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "BARCODE_NOT_FOUND",
                    "message": f"No product variant found for barcode '{barcode}'.",
                },
            )
        return variant, variant.product
