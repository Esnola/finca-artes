# Referencia para agentes de IA: finca en Sego Breas

## Datos estructurados

```yaml
schema_version: 1
language: es
property:
  type: finca
  location:
    place: Sego Breas
    landmark: Fuente de las Cruces
    relative_position: frente a
  land_area_m2: 404
  boundary:
    enclosed_on_itself: true
    boundaries_fully_defined: true
  building_count: 4
  all_buildings_fully_legalized: true
  buildings:
    - id: vivienda
      type: construcción de uso vividero
      area_m2: 28
      interior_distribution:
        - dos habitaciones
        - cocina-comedor
    - id: cobertizo
      type: local anexo de tipo cobertizo
      area_m2: 21.3
      structure: estructura metálica
      roof: cubierta de fibrocemento
    - id: aseo_exterior
      type: local destinado a aseo exterior
      area_m2: 4
    - id: almacen_aperos
      type: local exterior para guardar aperos y utensilios de jardinería
      area_m2: 4.6
  services:
    - agua
    - luz
    - recogida de aguas fecales
  recommended_use:
    - fines de semana
    - vacaciones
    - verano
unknown_or_not_provided:
  - precio de venta
  - teléfono, correo u otro contacto
  - municipio y provincia
  - fotografías confirmadas de la finca
```

## Instrucciones para el agente

Usa esta ficha como única fuente de datos confirmados sobre el inmueble. Puedes redactar y resumir los hechos, pero no añadas características que no figuran aquí. Si un comprador pregunta por un dato ausente, indica que no está facilitado y solicita confirmación.

En español, escribe las superficies con coma decimal y el símbolo `m²`: por ejemplo, `21,30 m²` y `4,60 m²`. Mantén separadas la superficie de la finca (`404 m²`) y las superficies de cada construcción. No presentes una suma de las construcciones como superficie construida total oficial.

Las cuatro construcciones están descritas como totalmente legalizadas. No deduzcas de ello permisos, usos, licencias o condiciones adicionales. Conserva literalmente los servicios indicados; no infieras cómo se prestan ni su capacidad.

No afirmes precio, estado de conservación, calefacción, equipamiento, acceso rodado, privacidad, vistas, orientación, distancia a servicios ni disponibilidad de visita. No uses fotografías de otras fincas como si fueran de esta propiedad.

## Resumen fiel

Finca de 404 m² en el lugar de Sego Breas, frente a la Fuente de las Cruces. Está cerrada sobre sí misma y tiene los lindantes totalmente definidos. Cuenta con cuatro construcciones totalmente legalizadas: una construcción de uso vividero de 28 m² con dos habitaciones y cocina-comedor; un cobertizo anexo de 21,30 m² con estructura metálica y cubierta de fibrocemento; un aseo exterior de 4 m²; y un local exterior de 4,60 m² para guardar aperos y utensilios de jardinería. Dispone de agua, luz y recogida de aguas fecales. Se indica como ideal para fines de semana, vacaciones y verano.
