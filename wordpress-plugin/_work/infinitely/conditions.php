<?php

function inf_get_condition_value($var, string $op, $value): bool
{
    $op = strtolower(trim($op));

    // Normalize operator names
    $op = str_replace(['-', ' '], '_', $op);
    $op = preg_replace('/_+/', '_', $op);

    // Allow external condition overrides
    $filtered = apply_filters(
        'inf_condition_evaluate',
        null,
        $var,
        $op,
        $value
    );

    if ($filtered !== null) {
        return (bool) $filtered;
    }

    switch ($op) {

        // Equality
        case 'equals':
            return $var == $value;

        case 'not_equals':
            return $var != $value;

        // Array comparisons
        case 'includes':
            if (is_array($var)) {
                return in_array($value, $var, false);
            }

            if (is_string($var)) {
                $decoded = json_decode($var, true);

                return is_array($decoded)
                    && in_array($value, $decoded, false);
            }

            return false;

        case 'not_includes':
            if (is_array($var)) {
                return !in_array($value, $var, false);
            }

            if (is_string($var)) {
                $decoded = json_decode($var, true);

                return is_array($decoded)
                    && !in_array($value, $decoded, false);
            }

            return true;

        // Numeric comparisons
        case 'greater':
            return is_numeric($var)
                && is_numeric($value)
                && (float) $var > (float) $value;

        case 'less':
            return is_numeric($var)
                && is_numeric($value)
                && (float) $var < (float) $value;

        case 'greater_equals':
            return is_numeric($var)
                && is_numeric($value)
                && (float) $var >= (float) $value;

        case 'less_equals':
            return is_numeric($var)
                && is_numeric($value)
                && (float) $var <= (float) $value;

        // String comparisons
        case 'contains':
            return is_string($var)
                && strpos(
                    mb_strtolower($var),
                    mb_strtolower((string) $value)
                ) !== false;

        case 'not_contains':
            return !(
                is_string($var)
                && strpos(
                    mb_strtolower($var),
                    mb_strtolower((string) $value)
                ) !== false
            );

        case 'starts_with':
            return is_string($var)
                && str_starts_with($var, (string) $value);

        case 'ends_with':
            return is_string($var)
                && str_ends_with($var, (string) $value);

        // Empty checks
        case 'is_empty':
            return $var === null
                || $var === ''
                || (is_array($var) && empty($var));

        case 'is_not_empty':
            return !(
                $var === null
                || $var === ''
                || (is_array($var) && empty($var))
            );
    }

    return false;
}

