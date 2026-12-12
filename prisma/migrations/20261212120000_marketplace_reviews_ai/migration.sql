-- Marketplace upgrade: product brand/content fields, denormalised discount & rating,
-- guest product reviews and customer feedback. Additive only — no data is removed.

-- AlterTable
ALTER TABLE `Product` ADD COLUMN `brand` VARCHAR(120) NULL,
    ADD COLUMN `discountPercent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN `features` JSON NULL,
    ADD COLUMN `highlights` JSON NULL,
    ADD COLUMN `ratingAverage` DECIMAL(3, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `ratingCount` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN `seoKeywords` VARCHAR(255) NULL,
    ADD COLUMN `specifications` JSON NULL,
    ADD COLUMN `tags` JSON NULL;

-- CreateTable
CREATE TABLE `ProductReview` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(80) NULL,
    `rating` TINYINT UNSIGNED NOT NULL,
    `body` TEXT NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `verifiedPurchase` BOOLEAN NOT NULL DEFAULT false,
    `userId` VARCHAR(191) NULL,
    `ipHash` CHAR(64) NULL,
    `locale` VARCHAR(8) NOT NULL DEFAULT 'en',
    `moderatedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductReview_productId_status_createdAt_idx`(`productId`, `status`, `createdAt`),
    INDEX `ProductReview_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `ProductReview_rating_idx`(`rating`),
    UNIQUE INDEX `ProductReview_productId_email_key`(`productId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerFeedback` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `type` ENUM('SUGGESTION', 'COMPLAINT', 'WEBSITE_EXPERIENCE', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `message` TEXT NOT NULL,
    `status` ENUM('NEW', 'IN_PROGRESS', 'RESOLVED', 'ARCHIVED') NOT NULL DEFAULT 'NEW',
    `adminNote` TEXT NULL,
    `fingerprint` CHAR(64) NOT NULL,
    `ipHash` CHAR(64) NULL,
    `locale` VARCHAR(8) NOT NULL DEFAULT 'en',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CustomerFeedback_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `CustomerFeedback_type_createdAt_idx`(`type`, `createdAt`),
    INDEX `CustomerFeedback_fingerprint_createdAt_idx`(`fingerprint`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Product_status_brand_idx` ON `Product`(`status`, `brand`);

-- CreateIndex
CREATE INDEX `Product_status_discountPercent_idx` ON `Product`(`status`, `discountPercent`);

-- CreateIndex
CREATE INDEX `Product_status_ratingAverage_idx` ON `Product`(`status`, `ratingAverage`);

-- AddForeignKey
ALTER TABLE `ProductReview` ADD CONSTRAINT `ProductReview_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Ratings are whole stars 1–5.
ALTER TABLE `ProductReview` ADD CONSTRAINT `ProductReview_rating_check` CHECK (`rating` BETWEEN 1 AND 5);

-- Backfill the denormalised discount (same rule as src/lib/currency/pricing.js:
-- sale price applies only while on sale and lower than the price; rounded half up).
UPDATE `Product`
SET `discountPercent` = CASE
  WHEN `onSale` = 1 AND `salePrice` IS NOT NULL AND `salePrice` < `price` AND `price` > 0
    THEN LEAST(99, ROUND((`price` - `salePrice`) * 100 / `price`))
  ELSE 0
END;
