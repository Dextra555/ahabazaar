ALTER TABLE `HomepageCampaign`
    ADD COLUMN `festivalCategory` VARCHAR(100) NOT NULL DEFAULT 'General',
    ADD COLUMN `region` VARCHAR(100) NOT NULL DEFAULT 'International',
    ADD COLUMN `timeZone` VARCHAR(100) NOT NULL DEFAULT 'Europe/London',
    ADD COLUMN `heroMobileImageUrl` VARCHAR(2048) NULL,
    ADD COLUMN `discountCode` VARCHAR(100) NULL,
    ADD COLUMN `discountPercent` DECIMAL(5, 2) NULL,
    ADD COLUMN `popupEnabled` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `popupTitle` VARCHAR(150) NULL,
    ADD COLUMN `popupDescription` TEXT NULL,
    ADD COLUMN `popupImageUrl` VARCHAR(2048) NULL,
    ADD COLUMN `popupCtaLabel` VARCHAR(80) NOT NULL DEFAULT 'Shop Now',
    ADD COLUMN `promotionalImageUrl` VARCHAR(2048) NULL;

CREATE TABLE `HomepageCampaignProduct` (
    `campaignId` VARCHAR(30) NOT NULL,
    `productId` VARCHAR(30) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `HomepageCampaignProduct_productId_idx`(`productId`),
    PRIMARY KEY (`campaignId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `HomepageCampaignProduct`
    ADD CONSTRAINT `HomepageCampaignProduct_campaignId_fkey`
    FOREIGN KEY (`campaignId`) REFERENCES `HomepageCampaign`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `HomepageCampaignProduct_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `Product`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
