ALTER TABLE `Product`
    ADD COLUMN `vendorId` VARCHAR(30) NULL,
    ADD COLUMN `vendorApprovalStatus` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    ADD COLUMN `vendorApprovalNote` VARCHAR(1000) NULL,
    ADD COLUMN `vendorReviewedByUserId` VARCHAR(30) NULL,
    ADD COLUMN `vendorReviewedAt` DATETIME(3) NULL,
    ADD INDEX `Product_vendorId_status_createdAt_idx` (`vendorId`, `status`, `createdAt`),
    ADD INDEX `Product_vendorApprovalStatus_status_idx` (`vendorApprovalStatus`, `status`),
    ADD INDEX `Product_vendorReviewedByUserId_idx` (`vendorReviewedByUserId`),
    ADD CONSTRAINT `Product_vendorId_fkey`
        FOREIGN KEY (`vendorId`) REFERENCES `Vendor` (`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `Product_vendorReviewedByUserId_fkey`
        FOREIGN KEY (`vendorReviewedByUserId`) REFERENCES `User` (`id`)
        ON DELETE SET NULL ON UPDATE CASCADE;
