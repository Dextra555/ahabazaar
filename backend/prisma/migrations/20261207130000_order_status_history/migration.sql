CREATE TABLE `OrderStatusHistory` (
    `id` VARCHAR(30) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `fromStatus` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED') NULL,
    `toStatus` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED') NOT NULL,
    `changedByUserId` VARCHAR(30) NULL,
    `note` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `OrderStatusHistory_orderId_createdAt_idx`(`orderId`, `createdAt`),
    INDEX `OrderStatusHistory_changedByUserId_idx`(`changedByUserId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `OrderStatusHistory`
    ADD CONSTRAINT `OrderStatusHistory_orderId_fkey`
    FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `OrderStatusHistory`
    ADD CONSTRAINT `OrderStatusHistory_changedByUserId_fkey`
    FOREIGN KEY (`changedByUserId`) REFERENCES `User`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `OrderStatusHistory` (
    `id`,
    `orderId`,
    `fromStatus`,
    `toStatus`,
    `note`,
    `createdAt`
)
SELECT
    LOWER(SUBSTRING(SHA2(CONCAT('order-status-history:', `id`), 256), 1, 30)),
    `id`,
    NULL,
    `status`,
    'Existing status recorded during order-history rollout.',
    CURRENT_TIMESTAMP(3)
FROM `Order`;
