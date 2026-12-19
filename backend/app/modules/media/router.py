import io
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import SecurityPrincipal, get_security_principal
from app.core.storage import storage
from app.db.session import get_db
from app.modules.catalog.models import ProductImage

router = APIRouter(prefix="/media", tags=["Media Storage"])

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_FOLDERS = {"products", "boutiques", "kyc", "branding", "banners"}
PROTECTED_STATIC_KEYS = {
    "products/27487cc39d0b4ec780a7c09f5f17e5f0.webp",
    "products/14ead1c2d388489794c70e945413f7df.jpg",
}


def _require_catalog_media_principal(principal: SecurityPrincipal) -> None:
    allowed_roles = {"SUPER_ADMIN", "MERCHANT_OWNER", "MERCHANT_ADMIN", "STORE_MANAGER"}
    has_role = any(r in allowed_roles for r in (principal.roles or ()))
    is_authorized = (
        principal.is_platform_user
        or has_role
        or principal.has_permission("catalog.products.delete")
        or principal.has_permission("catalog.products.update")
        or principal.has_permission("catalog.*")
        or principal.has_permission("platform.*")
        or principal.has_permission("platform.admin")
    )
    if not is_authorized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "PERMISSION_DENIED",
                "message": "Requires merchant or platform admin permissions to manage media.",
            },
        )


@router.post("/upload")
async def upload_media_file(
    file: Annotated[UploadFile, File(...)],
    folder: Annotated[str, Form()] = "products",
):
    """
    Directly upload an asset (image/document) to Cloudflare R2 bucket.
    Enforces file size limit (10MB), folder whitelisting, and strict MIME type validation.
    Returns the public CDN / custom domain URL.
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid file with filename required",
        )

    # Prevent directory traversal attacks
    target_folder = folder.strip().lower()
    if target_folder not in ALLOWED_FOLDERS:
        target_folder = "products"

    # Validate image or document mime types
    allowed_types = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/avif",
        "image/gif",
        "application/pdf",
    ]
    content_type = file.content_type or "image/jpeg"
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type {content_type} not supported. Allowed: {allowed_types}",
        )

    # Read and enforce max file size
    contents = await file.read(MAX_FILE_SIZE_BYTES + 1)
    if len(contents) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds maximum permitted limit of 10MB.",
        )

    try:
        public_url = storage.upload_file(
            file_obj=io.BytesIO(contents),
            filename=file.filename,
            content_type=content_type,
            folder=target_folder,
        )
        return {
            "url": public_url,
            "filename": file.filename,
            "content_type": content_type,
            "folder": target_folder,
            "size_bytes": len(contents),
            "storage_provider": "cloudflare-r2",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload file to Cloudflare R2: {e!s}",
        ) from e


@router.delete("")
async def delete_unreferenced_media(
    principal: Annotated[SecurityPrincipal, Depends(get_security_principal)],
    db: Annotated[AsyncSession, Depends(get_db)],
    url: Annotated[str, Query(description="R2 CDN URL or object key to remove if unreferenced")],
):
    """Delete an unreferenced R2 asset (e.g. replaced/removed before saving a product)."""
    _require_catalog_media_principal(principal)
    object_key = storage.extract_object_key(url)
    if not object_key:
        return {"deleted": False, "reason": "not_an_r2_asset"}
    prefix = object_key.split("/", 1)[0]
    if prefix not in ALLOWED_FOLDERS or object_key in PROTECTED_STATIC_KEYS:
        return {"deleted": False, "reason": "protected_asset"}

    # Ensure we never delete any object still attached in product_images
    existing_urls = (await db.execute(select(ProductImage.url))).scalars().all()
    if any(storage.extract_object_key(u) == object_key for u in existing_urls if u):
        return {"deleted": False, "reason": "still_referenced_in_db"}

    deleted = storage.delete_file(object_key)
    return {"deleted": deleted, "key": object_key}


@router.post("/sync-cleanup")
async def sync_and_prune_orphan_media(
    principal: Annotated[SecurityPrincipal, Depends(get_security_principal)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Compare live product_images against Cloudflare R2 products/ prefix and prune unreferenced orphans."""
    _require_catalog_media_principal(principal)
    db_urls = (await db.execute(select(ProductImage.url))).scalars().all()
    live_keys = {k for k in (storage.extract_object_key(u) for u in db_urls if u) if k}
    keep_keys = live_keys | PROTECTED_STATIC_KEYS

    r2_keys = storage.list_object_keys(prefix="products/")
    orphans = [k for k in r2_keys if k not in keep_keys]
    deleted_keys = [k for k in orphans if storage.delete_file(k)]
    return {
        "dbImageCount": len(live_keys),
        "r2BeforeCount": len(r2_keys),
        "orphansDeleted": len(deleted_keys),
        "r2AfterCount": len(r2_keys) - len(deleted_keys),
    }
