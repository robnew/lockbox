import { test, expect } from '@playwright/test';

test.describe('Encrypt/Decrypt functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should encrypt and decrypt text successfully', async ({ page }) => {
    const testText = 'Hello, 世界! This is a test message.';
    const testPassphrase = 'test-passphrase-123!@#';

    // Switch to encrypt tab and enter text
    await page.click('button:has-text("Encrypt")');
    await page.fill('textarea[placeholder*="text you want to encrypt"]', testText);
    await page.fill('input[type="password"]', testPassphrase);

    // Encrypt
    await page.click('button:has-text("Encrypt Text")');
    await expect(page.locator('textarea[readonly]')).toBeVisible();

    // Copy encrypted text
    await page.click('button:has-text("Copy")');
    await expect(page.locator('text=Copied to clipboard')).toBeVisible();

    // Switch to decrypt tab
    await page.click('button:has-text("Decrypt")');
    
    // Get encrypted text from clipboard
    const encryptedText = await page.evaluate(async () => {
      return await navigator.clipboard.readText();
    });

    // Paste and decrypt
    await page.fill('textarea[placeholder*="encrypted base64"]', encryptedText);
    await page.fill('input[type="password"]', testPassphrase);
    await page.click('button:has-text("Decrypt")');

    // Verify decrypted text
    await expect(page.locator('pre')).toBeVisible();
    const decryptedText = await page.textContent('pre');
    expect(decryptedText).toBe(testText);
  });

  test('should show error for wrong passphrase', async ({ page }) => {
    const testText = 'Hello, world!';
    const correctPassphrase = 'correct-passphrase';
    const wrongPassphrase = 'wrong-passphrase';

    // Encrypt with correct passphrase
    await page.click('button:has-text("Encrypt")');
    await page.fill('textarea[placeholder*="text you want to encrypt"]', testText);
    await page.fill('input[type="password"]', correctPassphrase);
    await page.click('button:has-text("Encrypt Text")');

    // Copy encrypted text
    await page.click('button:has-text("Copy")');

    // Switch to decrypt tab and use wrong passphrase
    await page.click('button:has-text("Decrypt")');
    
    const encryptedText = await page.evaluate(async () => {
      return await navigator.clipboard.readText();
    });

    await page.fill('textarea[placeholder*="encrypted base64"]', encryptedText);
    await page.fill('input[type="password"]', wrongPassphrase);
    await page.click('button:has-text("Decrypt")');

    // Should show error
    await expect(page.locator('text=Decryption failed: Invalid passphrase')).toBeVisible();
  });

  test('should show password strength meter', async ({ page }) => {
    await page.click('button:has-text("Encrypt")');

    // Test weak password
    await page.fill('input[type="password"]', '123');
    await expect(page.locator('text=Weak')).toBeVisible();

    // Test medium password
    await page.fill('input[type="password"]', 'password123');
    await expect(page.locator('text=Medium')).toBeVisible();

    // Test strong password
    await page.fill('input[type="password"]', 'StrongP@ssw0rd123!');
    await expect(page.locator('text=Very Strong')).toBeVisible();
  });
});
