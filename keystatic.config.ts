import { collection, config, fields } from '@keystatic/core';
import { slugDesdeTitulo } from './src/lib/slug';

export default config({
  storage: { kind: 'local' },
  collections: {
    areas: collection({
      label: 'Áreas de práctica',
      slugField: 'titulo',
      path: 'src/content/areas/*',
      format: { data: 'yaml' },
      schema: {
        titulo: fields.slug({
          name: { label: 'Título', validation: { isRequired: true } },
          slug: { label: 'Slug', generate: slugDesdeTitulo },
        }),
        resumen: fields.text({
          label: 'Resumen',
          multiline: true,
          validation: { length: { max: 160 } },
        }),
      },
    }),
  },
});
