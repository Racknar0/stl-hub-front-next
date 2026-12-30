'use client'

import ArrowOutward from '@mui/icons-material/ArrowOutward'
import usePublicPlans from '@/hooks/usePublicPlans'
import styles from './SupportChat.module.scss'

// Planes en miniatura dentro del chat: tocar uno abre directamente su pago (onPick(id));
// el enlace de abajo abre la comparación completa (onPick(null)).
export default function ChatPlans({ copy, compareLabel, locale, onPick }) {
  const { plans, failed, retry } = usePublicPlans()
  const money = (n) => n.toLocaleString(locale === 'en' ? 'en-US' : 'es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div className={styles.chatPlans}>
      {!plans && !failed && <p className={styles.chatPlansHint} role="status">{copy.loading}</p>}
      {failed && (
        <>
          <p className={styles.chatPlansHint} role="alert">{copy.unavailable}</p>
          <button type="button" className={styles.chatPlansCompare} onClick={retry}>{copy.retry}</button>
        </>
      )}
      {plans?.length > 0 && <p className={styles.chatPlansHint}>{copy.choose}</p>}
      {plans?.map((p) => (
        <button key={p.id} type="button" className={`${styles.chatPlan} ${p.highlight ? styles.chatPlanHighlight : ''}`} onClick={() => onPick(p.id)}>
          <span className={styles.chatPlanName}>
            {copy.days.replace('{n}', p.name)}
            {p.tag === 'recommended' && <small className={styles.chatPlanTag}>{copy.recommended}</small>}
            {p.tag === 'bestValue' && <small className={`${styles.chatPlanTag} ${styles.chatPlanTagValue}`}>{copy.bestValue}</small>}
          </span>
          <span className={styles.chatPlanPrice}>
            US${money(p.total)}
            {p.id !== '1m' && <small>US${money(p.monthly)}{copy.perMonth}</small>}
          </span>
        </button>
      ))}
      <button type="button" className={styles.chatPlansCompare} onClick={() => onPick(null)}>
        {compareLabel}<ArrowOutward fontSize="inherit" />
      </button>
    </div>
  )
}
