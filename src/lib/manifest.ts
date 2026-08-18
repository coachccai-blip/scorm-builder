import type { Course } from './schema'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Manifeste SCORM 1.2 : un seul SCO, pas de `masteryscore` (il n'y a pas de seuil),
 * tous les fichiers du zip déclarés, manifeste à la racine.
 */
export function buildManifest(course: Course, files: string[]): string {
  const id = `LEYTON-${course.slug.toUpperCase().replace(/[^A-Z0-9]/g, '-')}`
  const declared = files
    .slice()
    .sort()
    .map((f) => `      <file href="${escapeXml(f)}"/>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="${escapeXml(id)}-MANIFEST" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd
                      http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd
                      http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="${escapeXml(id)}-ORG">
    <organization identifier="${escapeXml(id)}-ORG">
      <title>${escapeXml(course.title)}</title>
      <item identifier="${escapeXml(id)}-ITEM" identifierref="${escapeXml(id)}-RES" isvisible="true">
        <title>${escapeXml(course.title)}</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="${escapeXml(id)}-RES" type="webcontent" adlcp:scormtype="sco" href="index.html">
${declared}
    </resource>
  </resources>
</manifest>
`
}

/** Coquille qui charge le player. Aucune ressource externe, jamais. */
export function buildIndexHtml(course: Course): string {
  return `<!DOCTYPE html>
<html lang="${course.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeXml(course.title)}</title>
<link rel="stylesheet" href="player/player.css">
</head>
<body>
<div id="app"></div>
<script src="course.js"></script>
<script src="player/player.js"></script>
</body>
</html>
`
}
