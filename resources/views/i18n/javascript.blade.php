<?php
   $translations = app('translation.loader')->load(app()->getLocale(), '*', '*');
   $locale = app()->getLocale();
   if (is_string($locale) && preg_match('/^[A-Za-z0-9_-]+$/', $locale)) {
      $hostFile = lang_path($locale.'.json');
      if (is_file($hostFile)) {
         $hostTranslations = json_decode(file_get_contents($hostFile), true, 512, JSON_THROW_ON_ERROR);
         if (!is_array($hostTranslations)) {
            throw new \RuntimeException('The host JSON translation file must contain an object.');
         }
         $translations = array_replace($translations, $hostTranslations);
      }
   }
   $entries = [];
   foreach ($translations as $source => $translation) {
      $entries[] = ['in' => $source, 'out' => $translation];
   }
   echo 'window.translations = '.json_encode($entries, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR).';';
