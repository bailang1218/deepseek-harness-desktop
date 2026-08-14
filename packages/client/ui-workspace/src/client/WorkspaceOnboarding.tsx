/** First-use guidance shown until the user registers an actual project directory. */
import { Button, IconProjectAddOutline16 } from '@deepseek-ai/dsh-client-ui-primitives'
import type { WorkspaceBrowserProps } from './contract/slots.ts'
import css from './WorkspaceOnboarding.module.css'

export function WorkspaceOnboarding({
  available,
  onStart,
  t,
}: {
  available: boolean
  onStart: () => void
  t: WorkspaceBrowserProps['t']
}) {
  return (
    <section className={css.root} aria-labelledby="workspace-onboarding-title">
      <span className={css.mark} aria-hidden="true"><IconProjectAddOutline16 size={22} /></span>
      <h2 id="workspace-onboarding-title">{t('onboarding.title')}</h2>
      <p>{t('onboarding.description')}</p>
      <ol>
        <li>{t('onboarding.step.folder')}</li>
        <li>{t('onboarding.step.session')}</li>
        <li>{t('onboarding.step.chat')}</li>
      </ol>
      {available && (
        <Button variant="primary" className={css.action} onClick={onStart}>
          <IconProjectAddOutline16 size={16} />
          {t('onboarding.action')}
        </Button>
      )}
    </section>
  )
}
