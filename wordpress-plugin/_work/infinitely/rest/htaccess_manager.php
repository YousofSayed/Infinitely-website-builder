<?php
/**
 * Infinitely Studio — .htaccess Manager
 * 
 * Reads / writes / restores .htaccess rules dynamically.
 * Used to raise PHP upload limits only during upload windows.
 */

if (!defined('ABSPATH')) exit;

/**
 * Read the current .htaccess content (empty string if missing).
 */
function inf_htaccess_read(): string
{
    $file = ABSPATH . '.htaccess';
    return file_exists($file) ? (string) file_get_contents($file) : '';
}

/**
 * Write content to .htaccess (creates if missing).
 */
function inf_htaccess_write(string $content): bool
{
    $file = ABSPATH . '.htaccess';
    return file_put_contents($file, $content, LOCK_EX) !== false;
}

/**
 * Backup current .htaccess into wp-content/uploads/.infinitely-htaccess-backup
 * so we can restore it later.
 */
function inf_htaccess_backup(): bool
{
    $upload_dir = wp_upload_dir();
    $backup_file = $upload_dir['basedir'] . '/.infinitely-htaccess-backup';

    // Only backup if we don't already have one (prevents overwriting original)
    if (file_exists($backup_file)) {
        return true;
    }

    $current = inf_htaccess_read();
    return file_put_contents($backup_file, $current, LOCK_EX) !== false;
}

/**
 * Restore .htaccess from the backup file.
 */
function inf_htaccess_restore(): bool
{
    $upload_dir  = wp_upload_dir();
    $backup_file = $upload_dir['basedir'] . '/.infinitely-htaccess-backup';

    if (!file_exists($backup_file)) {
        return false;
    }

    $original = file_get_contents($backup_file);
    $ok = inf_htaccess_write($original);

    if ($ok) {
        @unlink($backup_file); // remove backup after successful restore
    }
    return $ok;
}

/**
 * Generate the high-limits block that gets injected into .htaccess.
 *
 * @param int $max_filesize_mb   upload_max_filesize in MB
 * @param int $post_max_mb       post_max_size in MB
 * @param int $max_files         max_file_uploads
 */
function inf_htaccess_build_limits_block(
    int $max_filesize_mb = 512,
    int $post_max_mb    = 512,
    int $max_files      = 200
): string {
    $marker     = '# BEGIN Infinitely Studio Upload Limits';
    $end_marker = '# END Infinitely Studio Upload Limits';

    return <<<HTACCESS

{$marker}
<IfModule mod_php.c>
    php_value upload_max_filesize {$max_filesize_mb}M
    php_value post_max_size {$post_max_mb}M
    php_value max_file_uploads {$max_files}
    php_value max_input_vars 10000
    php_value memory_limit 512M
    php_value max_execution_time 300

    # 🔥 Suppress HTML warnings — keeps REST JSON clean
    php_flag display_errors off
    php_flag display_startup_errors off
    php_flag log_errors on
    php_value error_log wp-content/uploads/infinitely-php-errors.log
</IfModule>

<IfModule mod_php7.c>
    php_value upload_max_filesize {$max_filesize_mb}M
    php_value post_max_size {$post_max_mb}M
    php_value max_file_uploads {$max_files}
    php_value max_input_vars 10000
    php_value memory_limit 512M
    php_value max_execution_time 300
    php_flag display_errors off
    php_flag display_startup_errors off
    php_flag log_errors on
    php_value error_log wp-content/uploads/infinitely-php-errors.log
</IfModule>

<IfModule mod_php8.c>
    php_value upload_max_filesize {$max_filesize_mb}M
    php_value post_max_size {$post_max_mb}M
    php_value max_file_uploads {$max_files}
    php_value max_input_vars 10000
    php_value memory_limit 512M
    php_value max_execution_time 300
    php_flag display_errors off
    php_flag display_startup_errors off
    php_flag log_errors on
    php_value error_log wp-content/uploads/infinitely-php-errors.log
</IfModule>
{$end_marker}

HTACCESS;
}

/**
 * Inject the high-limits block into .htaccess.
 * - Backs up original on first call.
 * - Replaces existing block on subsequent calls (idempotent).
 */
function inf_htaccess_apply_limits(
    int $max_filesize_mb = 512,
    int $post_max_mb    = 512,
    int $max_files      = 200
): array {
    $marker     = '# BEGIN Infinitely Studio Upload Limits';
    $end_marker = '# END Infinitely Studio Upload Limits';
    $block      = inf_htaccess_build_limits_block($max_filesize_mb, $post_max_mb, $max_files);

    // 1. Backup original (only once)
    inf_htaccess_backup();

    // 2. Read current
    $current = inf_htaccess_read();

    // 3. Replace or append
    if (strpos($current, $marker) !== false) {
        $pattern = '/' . preg_quote($marker, '/') . '.*?' . preg_quote($end_marker, '/') . '/s';
        $new_content = preg_replace($pattern, trim($block), $current);
    } else {
        // Insert BEFORE "# BEGIN WordPress" so WP rewrite rules still work
        $wp_marker = '# BEGIN WordPress';
        if (strpos($current, $wp_marker) !== false) {
            $new_content = str_replace($wp_marker, trim($block) . "\n\n" . $wp_marker, $current);
        } else {
            $new_content = $current . "\n" . $block;
        }
    }

    $ok = inf_htaccess_write($new_content);

    return [
        'success'           => $ok,
        'upload_max_filesize' => "{$max_filesize_mb}M",
        'post_max_size'     => "{$post_max_mb}M",
        'max_file_uploads'  => $max_files,
    ];
}