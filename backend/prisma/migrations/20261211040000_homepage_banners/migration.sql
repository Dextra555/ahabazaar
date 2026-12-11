CREATE TABLE `HomepageBanner` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `imageUrl` VARCHAR(2048) NOT NULL,
    `mobileImageUrl` VARCHAR(2048) NULL,
    `altText` VARCHAR(255) NULL,
    `linkUrl` VARCHAR(2048) NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `HomepageBanner_enabled_sortOrder_createdAt_idx`(`enabled`, `sortOrder`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
