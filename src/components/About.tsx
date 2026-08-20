import { BLOCK_LABELS } from '../lib/schema'
import { CopyButton, Icon, SectionTitle } from './ui'

const PRINCIPLE = `prompt / PPTX / PDF  →  Claude Code  →  course.json (+ SVG inline)
                                            │
                        ┌───────────────────┴────────────────────┐
                        ▼                                        ▼
               aperçu dans l'app                      build SCORM 1.2 (.zip)
               (fausse API LMS)                       player + course.json`

const BLOCKS: { type: keyof typeof BLOCK_LABELS; text: string }[] = [
  { type: 'hero', text: 'Titre, accroche, 2 à 3 chiffres-clés animés. Un seul par module, en ouverture.' },
  { type: 'narrative', text: '3 paragraphes au maximum, 90 mots chacun. C’est cette limite qui garde le format « micro ».' },
  { type: 'hotspots', text: 'Schéma à points cliquables, navigable au clavier. 3 à 6 points.' },
  { type: 'slider-sim', text: 'Curseur qui bascule entre états dessinés — jamais de morphing généré, trop fragile.' },
  { type: 'branching', text: 'Étude de cas. Aucun choix n’est puni : chaque conséquence explique le réel.' },
  { type: 'sorting', text: 'Glisser-déposer à la souris et alternative clavier. 4 à 8 items.' },
  { type: 'keypoints', text: 'Récapitulatif de fin de boucle, 3 à 4 affirmations courtes.' },
  {
    type: 'video',
    text: 'Vidéo déjà existante, embarquée dans le module. Une par séquence au maximum, jamais en ouverture ni en clôture.',
  },
]

const ENGAGEMENT = [
  {
    title: 'Fil narratif',
    text: 'Un rôle donné au participant dès l’ouverture, repris dans les débriefings et dans la synthèse.',
  },
  {
    title: 'Jauge d’enjeu',
    text: 'La progression racontée plutôt que comptée : elle suit exactement les écrans vus et les questions répondues.',
  },
  {
    title: 'Profil de décision',
    text: 'Un portrait du style de décision, calculé à partir des choix réellement faits. Jamais une note, jamais un jugement.',
  },
  {
    title: 'Question de confiance',
    text: '« Plutôt sûr, ou vous tentez ? » posée avant la réponse. Elle n’entre pas dans le décompte des questions et n’ajuste que le ton du retour.',
  },
  {
    title: 'Narration audio',
    text: 'Un bouton de lecture sur chaque écran, avec choix de vitesse. Un fichier enregistré s’il existe, sinon la voix du navigateur — jamais de lecture automatique.',
  },
  {
    title: 'Exploration libre',
    text: 'Une fois le module terminé, les écrans interactifs se rejouent sans enjeu. Rien n’est renvoyé au LMS à ce stade.',
  },
]

const RULES = [
  '3 à 4 boucles « théorie immersive → mini-quiz »',
  '5 questions au maximum sur tout le module',
  'aucun seuil de réussite : le quiz ancre, il ne sanctionne pas',
  'au moins un bloc interactif par boucle',
  'jamais deux fois la même mécanique dans deux boucles consécutives',
  'complétion quand tous les écrans ont été vus et toutes les questions répondues',
  'un seul emoji par paragraphe ou par ligne',
  'aucune ressource externe dans le paquet — à une exception près : la vidéo d’un bloc « video »',
]

export function About() {
  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-10">
        <p className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.2em] text-accent-ink">
          <span className="h-px w-6 bg-accent-ink" />
          Comment ça marche
        </p>
        <h1 className="font-title text-[clamp(26px,4vw,38px)] font-bold leading-tight tracking-tight text-ink">
          Le cours généré n’est jamais du code.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
          L’IA produit un seul artefact : un <code className="text-accent-ink">course.json</code> validé par un
          schéma. Un player générique, écrit une fois à la main et testé, sait rendre n’importe quel
          document conforme. Trois conséquences, toutes souhaitables : la qualité visuelle ne dépend
          plus de l’humeur d’une génération, améliorer le player améliore rétroactivement toutes les
          formations déjà archivées, et le JSON reste éditable, versionnable, diffable, traduisible.
        </p>
      </header>

      <section className="surface mb-6 overflow-x-auto p-6">
        <pre className="whitespace-pre font-mono text-[12px] leading-relaxed text-ink-2">{PRINCIPLE}</pre>
      </section>

      <section className="surface mb-6 p-6">
        <SectionTitle hint="Ces règles sont vérifiées automatiquement : un module qui les enfreint ne s’exporte pas.">
          Les règles du format
        </SectionTitle>
        <ul className="grid gap-2 sm:grid-cols-2">
          {RULES.map((rule) => (
            <li key={rule} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-2">
              <span className="mt-1 text-ok">
                <Icon name="check" size={14} />
              </span>
              {rule}
            </li>
          ))}
        </ul>
      </section>

      <section className="surface mb-6 p-6">
        <SectionTitle hint="Le player possède un composant par type. N’ajouter un type qu’en même temps que son rendu et son test.">
          La bibliothèque de blocs
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {BLOCKS.map((block) => (
            <div key={block.type} className="rounded-xl border border-brand/10 bg-brand/[.03] p-4">
              <p className="font-title text-[13.5px] font-semibold text-ink">
                {BLOCK_LABELS[block.type]}
                <code className="ml-2 text-[11px] font-normal text-ink-3">{block.type}</code>
              </p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">{block.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="surface mb-6 p-6">
        <SectionTitle hint="Ni badges, ni classement, ni comparaison entre apprenants : l’engagement se joue dans le module, pas à côté.">
          Ce qui tient l’attention
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {ENGAGEMENT.map((item) => (
            <div key={item.title} className="rounded-xl border border-brand/10 bg-brand/[.03] p-4">
              <p className="font-title text-[13.5px] font-semibold text-ink">{item.title}</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="surface mb-6 p-6">
        <SectionTitle hint="Ce que le module remonte au LMS, et rien de plus.">
          Le contrat SCORM 1.2
        </SectionTitle>
        <dl className="space-y-2.5">
          {[
            ['cmi.core.lesson_status', 'incomplete au lancement, completed quand tout a été vu et répondu'],
            ['cmi.core.score.raw', 'score sur 100, informatif, ne conditionne rien'],
            ['cmi.core.lesson_location', 'identifiant de l’écran courant'],
            ['cmi.suspend_data', 'écrans vus, réponses, position — format compact, limite stricte de 4 096 caractères'],
            ['cmi.core.exit', 'suspend en cours de route, vide une fois le module complété'],
            ['cmi.interactions.n', 'une entrée par question : id, type=choice, réponse, résultat'],
          ].map(([key, text]) => (
            <div key={key} className="flex flex-wrap gap-x-4 gap-y-1 border-b border-brand/[.07] pb-2.5 last:border-0">
              <dt className="w-[210px] shrink-0 font-mono text-[12px] text-accent-ink">{key}</dt>
              <dd className="min-w-[240px] flex-1 text-[13px] leading-relaxed text-ink-2">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="surface p-6">
        <SectionTitle hint="Tout se passe dans le dépôt : c’est ce qui permet à Claude Code d’ajouter ou de modifier une formation sans passer par une API.">
          Où vivent les formations
        </SectionTitle>
        <pre className="mb-4 overflow-x-auto whitespace-pre rounded-xl border border-brand/10 bg-bg-2 p-4 font-mono text-[12px] leading-relaxed text-ink-2">
{`src/content/courses/
├── cir-decouverte.json        module de référence, écrit à la main
└── <slug>.json                une formation = un fichier`}
        </pre>
        <p className="mb-4 text-[13.5px] leading-relaxed text-ink-2">
          Ajouter un fichier suffit à faire apparaître la formation dans la galerie. Les retouches
          faites depuis l’éditeur restent, elles, dans le navigateur : exportez le JSON et
          committez-le pour les partager.
        </p>
        <CopyButton
          value={
            'Ouvre l’atelier SCORM et lis src/content/courses/cir-decouverte.json comme référence, ' +
            'puis ajoute une nouvelle formation en écrivant un course.json conforme au schéma de src/lib/schema.ts. ' +
            'Lance npm test avant de conclure.'
          }
          label="Copier la consigne de démarrage"
          variant="primary"
          size="md"
        />
      </section>
    </div>
  )
}
