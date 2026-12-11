CREATE TABLE `delivery_partners` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(32) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `profileImageUrl` VARCHAR(2048) NULL,
    `address` TEXT NULL,
    `vehicleType` VARCHAR(80) NULL,
    `vehicleNumber` VARCHAR(50) NULL,
    `accountStatus` ENUM('ACTIVE', 'INACTIVE', 'DELETED') NOT NULL DEFAULT 'ACTIVE',
    `availabilityStatus` ENUM('AVAILABLE', 'BUSY', 'OFFLINE') NOT NULL DEFAULT 'AVAILABLE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `delivery_partners_accountStatus_availabilityStatus_name_idx`(`accountStatus`, `availabilityStatus`, `name`),
    UNIQUE INDEX `delivery_partners_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `delivery_assignments` (
    `id` VARCHAR(30) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `deliveryPartnerId` VARCHAR(30) NOT NULL,
    `assignedByAdminId` VARCHAR(30) NOT NULL,
    `status` ENUM('ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
    `earningsAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `acceptedAt` DATETIME(3) NULL,
    `pickedUpAt` DATETIME(3) NULL,
    `outForDeliveryAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `failedAt` DATETIME(3) NULL,
    `failureReason` VARCHAR(1000) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `delivery_assignments_orderId_key`(`orderId`),
    INDEX `delivery_assignments_deliveryPartnerId_status_assignedAt_idx`(`deliveryPartnerId`, `status`, `assignedAt`),
    INDEX `delivery_assignments_status_assignedAt_idx`(`status`, `assignedAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `delivery_assignments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `delivery_assignments_deliveryPartnerId_fkey` FOREIGN KEY (`deliveryPartnerId`) REFERENCES `delivery_partners`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `delivery_assignments_assignedByAdminId_fkey` FOREIGN KEY (`assignedByAdminId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `delivery_status_history` (
    `id` VARCHAR(30) NOT NULL,
    `assignmentId` VARCHAR(30) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `deliveryPartnerId` VARCHAR(30) NOT NULL,
    `changedByAdminId` VARCHAR(30) NULL,
    `changedByPartnerId` VARCHAR(30) NULL,
    `fromStatus` ENUM('ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED') NULL,
    `toStatus` ENUM('ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED') NOT NULL,
    `reason` VARCHAR(1000) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `delivery_status_history_orderId_createdAt_idx`(`orderId`, `createdAt`),
    INDEX `delivery_status_history_assignmentId_createdAt_idx`(`assignmentId`, `createdAt`),
    INDEX `delivery_status_history_deliveryPartnerId_createdAt_idx`(`deliveryPartnerId`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `delivery_status_history_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `delivery_assignments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `delivery_status_history_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `delivery_status_history_deliveryPartnerId_fkey` FOREIGN KEY (`deliveryPartnerId`) REFERENCES `delivery_partners`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `delivery_status_history_changedByAdminId_fkey` FOREIGN KEY (`changedByAdminId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `delivery_status_history_changedByPartnerId_fkey` FOREIGN KEY (`changedByPartnerId`) REFERENCES `delivery_partners`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
