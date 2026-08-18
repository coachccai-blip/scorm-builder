/**
 * Accès à l'atelier.
 *
 * À lire avant de s'y fier : l'application est un site statique. Le mot de passe
 * n'est pas vérifié par un serveur — il ne fait que déverrouiller l'interface dans
 * le navigateur. Seul l'empreinte SHA-256 est publiée, jamais le mot de passe lui-même,
 * mais quelqu'un qui lit le code source peut contourner l'écran d'entrée.
 * C'est une barrière contre les visiteurs de passage, pas un contrôle d'accès :
 * ne mettez ici aucune formation qui ne pourrait pas être publique.
 */

/** Empreinte SHA-256 du mot de passe. Le mot de passe lui-même n'apparaît nulle part. */
export const ACCESS_DIGEST = '668c8d59fa697301c991b0cc046416d354dda9551a8455a73f4e6186e15c24be'
export const ACCESS_KEY = 'atelier.acces.v1'

const DIGEST = ACCESS_DIGEST
const STORAGE_KEY = ACCESS_KEY

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function checkPassword(candidate: string): Promise<boolean> {
  try {
    return (await sha256(candidate.trim())) === DIGEST
  } catch {
    // `crypto.subtle` n'existe qu'en contexte sécurisé (https ou localhost).
    return false
  }
}

export function isUnlocked(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === DIGEST
  } catch {
    return false
  }
}

export function unlock() {
  try {
    localStorage.setItem(STORAGE_KEY, DIGEST)
  } catch {
    /* navigation privée : l'accès vaudra pour la session en cours seulement */
  }
}

export function lock() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* rien à faire */
  }
}
