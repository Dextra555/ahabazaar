CREATE TABLE `InventoryAdjustment` (
    `id` VARCHAR(30) NOT NULL,
    `variantId` VARCHAR(30) NOT NULL,
    `changedByUserId` VARCHAR(30) NULL,
    `stockBefore` INTEGER UNSIGNED NOT NULL,
    `stockAfter` INTEGER UNSIGNED NOT NULL,
    `lowStockThresholdBefore` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `lowStockThresholdAfter` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `reason` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `InventoryAdjustment_variantId_createdAt_idx`(`variantId`, `createdAt`),
    INDEX `InventoryAdjustment_changedByUserId_createdAt_idx`(`changedByUserId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `InventoryAdjustment`
    ADD CONSTRAINT `InventoryAdjustment_variantId_fkey`
    FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `InventoryAdjustment`
    ADD CONSTRAINT `InventoryAdjustment_changedByUserId_fkey`
    FOREIGN KEY (`changedByUserId`) REFERENCES `User`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
