import type { Config } from 'stylelint'

export default {
  extends: 'stylelint-config-standard',
  overrides: [
    {
      files: ['src/shared/theme/*.css'],
      rules: {
        'scale-unlimited/declaration-strict-value': null,
        // The reset and the kinds of text are written for elements.
        'selector-max-type': null,
        'selector-max-universal': null,
        'selector-pseudo-class-disallowed-list': null,
      },
    },
  ],
  plugins: ['stylelint-declaration-strict-value', 'stylelint-plugin-use-baseline'],
  rules: {
    'declaration-no-important': true,
    'max-nesting-depth': [3, { ignore: ['pseudo-classes'] }],
    'plugin/use-baseline': [true, { available: 'newly', ignoreProperties: { 'user-select': [] } }],
    // Safari still needs the prefix.
    'property-no-vendor-prefix': [true, { ignoreProperties: ['user-select'] }],
    // A block does not place itself. Its parent does, on one of its own elements.
    'rule-selector-property-disallowed-list': { '/^\\.[a-z0-9-]+$/': ['/^margin/'] },
    'scale-unlimited/declaration-strict-value': [
      [
        '/color/',
        // biome-ignore lint/security/noSecrets: A pattern for property names.
        '/^(background|fill|stroke|box-shadow|opacity|z-index)$/',
        '/^font-(size|weight)$/',
        '/radius/',
        '/^(gap|padding|margin)/',
        '/size$/',
        'letter-spacing',
        'line-height',
      ],
      { ignoreValues: ['/%$/', '0', '1', 'auto', 'currentColor', 'inherit', 'none'] },
    ],
    // `&__body` and `&--modifier` are joined to the name of their block by the build.
    'selector-class-pattern': '^[a-z][a-z0-9-]*(__[a-z0-9-]+)?(--[a-z0-9-]+)?$',
    // Elements and modifiers are written inside their block, so a full name is never typed.
    'selector-disallowed-list': [
      ['/\\.[a-z0-9-]+(__|--)/'],
      { message: 'Write it as &__name or &--name inside its block' },
    ],
    'selector-max-compound-selectors': 2,
    'selector-max-id': 0,
    'selector-max-specificity': '0,3,0',
    'selector-max-type': [0, { ignore: ['compounded'] }],
    'selector-max-universal': 0,
    // A nested name is `&__element` or `&--modifier`, alone or in a list: never `&-part`.
    'selector-nested-pattern':
      '^(?:(?:&(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?(?:[:\\[ +>~.][^,]*)?|[^&,][^,]*)(?:,\\s*|$))+$',
    // What a host looks like is a standard, which belongs into the theme.
    'selector-pseudo-class-disallowed-list': ['host'],
    'value-keyword-case': ['lower', { camelCaseSvgKeywords: true }],
  },
} satisfies Config
