<!DOCTYPE html>
<html <?php language_attributes(); ?>>

<head>
    <?php wp_head(); ?>
</head>

<body <?php body_class(); ?>>
    <?php wp_body_open(); ?>
    <?php
    // Output your full builder HTML (template wraps post)
    // echo '<h1 style="color:red">Hellllow</h1>';
    echo $GLOBALS['inf_full_html'];
    ?>

    <?php wp_footer(); ?>
</body>

</html>