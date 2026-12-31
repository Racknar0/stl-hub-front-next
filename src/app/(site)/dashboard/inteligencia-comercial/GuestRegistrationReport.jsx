'use client'

import React, { useState } from 'react'
import Help from '@/components/dashboard/DashboardHelp'
import './GuestRegistrationReport.scss'

const measures = [
  ['visitors', 'Vieron el registro', 'Saw the prompt',
    'Cada navegador identificado cuenta una vez en el grupo de su primera vista. Reabrir el cuadro no suma otro invitado. Borrar cookies o cambiar de dispositivo puede generar otro identificador.',
    'Each identified browser counts once, based on its first view. Reopening the prompt does not add a visitor. Clearing cookies or changing devices may create another ID.'],
  ['starts', 'Iniciaron el registro', 'Started sign-up',
    'Empezaron a llenar el formulario o iniciaron Google desde el registro de esa ficha. Google puede reconocer una cuenta existente. Abrir el formulario sin interactuar con él no cuenta.',
    'Started filling in the form or started Google from sign-up for that model. Google can recognize an existing account. Opening the form alone does not count.'],
  ['registrations', 'Crearon una cuenta', 'Created an account',
    'El servidor creó una cuenta nueva en el mismo recorrido y para el mismo modelo. Iniciar sesión con una cuenta existente no suma un registro. Si se pierde la señal de inicio, la cuenta nueva sigue contando.',
    'The server created a new account on the same journey for the same model. Existing accounts do not count. A new account still counts if its start event was lost.'],
  ['buyers', 'Compraron Premium', 'Bought Premium',
    'Invitados que crearon cuenta y pagaron dentro de los 7 días desde la primera vista. Solo cuentan pagos completados. Varios pagos de una cuenta cuentan como un comprador.',
    'Visitors who created an account and paid within 7 days of the first view. Only completed payments count. Multiple payments count as one buyer.'],
]

export default function GuestRegistrationReport({ data, en }) {
  const [complete, setComplete] = useState(false)
  const [history, setHistory] = useState(false)
  const inline = Boolean(data.inline) && !history
  const t = (es, english) => en ? english : es
  const format = (n, digits = 0) => n.toLocaleString(en ? 'en-US' : 'es-CO', { maximumFractionDigits: digits })
  const groups = inline ? [{ ...data.inline, variant: 'inline' }]
    : ['A', 'B'].map(key => data.variants.find(row => row.variant === key))
  const total = groups.reduce((sum, row) => sum + row.visitors, 0)
  const pending = total - groups.reduce((sum, row) => sum + row.matureVisitors, 0)
  const values = groups.map(row => complete ? {
    variant: row.variant,
    visitors: row.matureVisitors, starts: row.matureStarts, registrations: row.matureRegistrations, buyers: row.matureBuyers,
  } : row)
  const rate = (row, field) => row.visitors ? 100 * row[field] / row.visitors : null
  const [a, b] = values.map(row => rate(row, 'registrations'))
  const diff = a == null || b == null ? null : Math.round((b - a) * 100) / 100
  const title = t('Registro al descargar', 'Sign-up on download')
  const delta = t('Diferencia en registros', 'Sign-up rate difference')
  return <section className="ci-panel ci-guest">
    <div className="ci-head">
      <h2>{title}<Help label={title}
        es="La ficha permite crear una cuenta sin salir del modelo. La prueba anterior se consulta por separado en el histórico A/B."
        en="Guests can create an account on the model page. The previous experiment is available separately in A/B history." /></h2>
      {data.inline && <div className="ci-switch" role="group" aria-label={t('Formulario', 'Form')}>
        <button type="button" aria-pressed={inline} onClick={() => setHistory(false)}>{t('En la ficha', 'On model page')}</button>
        <button type="button" aria-pressed={!inline} onClick={() => setHistory(true)}>{t('Histórico A/B', 'A/B history')}</button>
      </div>}
      <div className="ci-switch" role="group" aria-label={t('Tiempo de seguimiento', 'Follow-up time')}>
        <button type="button" aria-pressed={!complete} onClick={() => setComplete(false)}>{t('Hasta ahora', 'So far')}</button>
        <button type="button" aria-pressed={complete} onClick={() => setComplete(true)}>{t('7 días completos', 'Full 7 days')}</button>
      </div>
    </div>
    <p className="ci-muted">{t(
      'El período elige a quienes vieron el registro por primera vez. Seguimos sus resultados durante 7 días, incluso si terminan después del período elegido.',
      'Dates select visitors by their first view. We follow their results for 7 days, even if this extends beyond the selected dates.')}</p>
    <table aria-label={title}>
      <thead><tr>
        <th scope="col">{t('Invitados', 'Guests')}</th>
        {inline ? <th scope="col">{t('Registro en la ficha', 'On-page sign-up')}</th> : <>
          <th scope="col"><span>A</span>{t('Anterior', 'Previous')}</th>
          <th scope="col"><span>B</span>{t('Nuevo', 'New')}</th>
        </>}
      </tr></thead>
      <tbody>{measures.map(([field, es, english, helpEs, helpEn]) => {
        const label = t(es, english)
        return <tr key={field} className={field === 'registrations' ? 'ci-guest-focus' : undefined}>
          <th scope="row">{label}<Help label={label} es={helpEs} en={helpEn} /></th>
          {values.map(row => {
            const percentage = rate(row, field)
            return <td key={row.variant}>
              {field === 'visitors' ? <strong>{format(row.visitors)}</strong> : <>
                <strong>{percentage == null ? '—' : format(percentage, 2) + ' %'}</strong>
                <small>{format(row[field])} {t('de', 'of')} {format(row.visitors)}</small>
                {percentage != null && <div aria-hidden="true" className="ci-rail"><i style={{width: percentage + '%'}} /></div>}
              </>}
            </td>
          })}
        </tr>
      })}</tbody>
    </table>
    <div className="ci-guest-result" aria-live="polite">
      {!total ? <strong>{t('Sin primeras vistas registradas en este período.', 'No first views recorded for this period.')}</strong>
        : inline ? null
        : diff == null ? <strong>{t('Se necesitan invitados en ambas versiones para comparar.', 'Both versions need visitors to compare.')}</strong>
          : <div>{delta}<Help label={delta}
            es="Porcentaje de invitados que crean cuenta con B menos el de A. Pasar de 10 % a 12 % equivale a ganar 2 puntos porcentuales. Esta diferencia por sí sola no demuestra que una versión sea mejor."
            en="B’s account creation rate minus A’s. Moving from 10% to 12% is a gain of 2 percentage points. The difference alone does not establish a winner." />
            <strong>{diff > 0 ? '+' : ''}{format(diff, 2)} {t('puntos porcentuales', 'percentage points')}</strong>
          </div>}
      {pending > 0 && <p className="ci-guest-pending">{complete
        ? t('Se excluyen quienes aún no completan los 7 días.', 'Visitors with less than 7 days of follow-up are excluded.')
        : t('Datos provisionales. Aún no han pasado 7 días para', 'Preliminary data. Still within 7 days for') + ' ' + format(pending) + ' ' + t('de', 'of') + ' ' + format(total) + '.'}</p>}
    </div>
    <p className="ci-muted">{t(
      'Cada porcentaje usa como base a todos los invitados de su versión. Solo se incluyen navegadores con medición disponible. El historial de eventos se conserva 120 días.',
      'Each percentage uses all measured visitors in its group. Only measurable browsers are included. Event history is kept for 120 days.')}</p>
  </section>
}
