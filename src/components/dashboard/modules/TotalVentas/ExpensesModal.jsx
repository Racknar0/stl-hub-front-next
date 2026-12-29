"use client"
import React, { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Dialog, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import HttpService from '@/services/HttpService'
import Help from '@/components/dashboard/DashboardHelp'
import { confirmAlert } from '@/helpers/alerts'
import { formatCop, isActiveIn } from './salesMonths'

const http = new HttpService()
const PATH = '/metrics/expenses'

// En pesos el punto separa miles (60.000); en dólares se admite coma o punto decimal
const parseAmount = (text, currency) => (currency === 'COP'
  ? Number(String(text).replace(/\D/g, ''))
  : Number(String(text).replace(',', '.')))

const formatInput = (text, currency) => {
  if (currency !== 'COP') return String(text).replace(/[^\d.,]/g, '')
  const digits = String(text).replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('es-CO') : ''
}

export default function ExpensesModal({ open, onClose, months, expenses, onChanged }) {
  const [month, setMonth] = useState('')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setMonth(months[months.length - 1].key)
    setForm(null)
    setError('')
    onChanged().catch(() => setError('No se pudieron cargar los gastos. Cierra y vuelve a intentarlo.'))
    // Solo al abrir: recargar los gastos no debe cambiar el mes elegido
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const current = months.find((m) => m.key === month) || months[months.length - 1]
  const active = expenses.filter((e) => isActiveIn(e, current.key))
  const sections = [
    { recurring: true, title: 'Fijos mensuales', add: 'Añadir gasto fijo' },
    { recurring: false, title: `Solo ${current.longLabel}`, add: 'Añadir gasto de este mes' },
  ]

  const openForm = (values) => {
    setError('')
    // Un fijo nuevo cuenta, por defecto, en todos los meses de la gráfica
    setForm({ id: null, name: '', amount: '', currency: 'COP', start: months[0].key, ...values })
  }

  const run = async (action) => {
    setSaving(true)
    setError('')
    try {
      await action()
      setForm(null)
      await onChanged().catch(() => setError('Se guardó, pero no se pudo actualizar la lista. Cierra y vuelve a abrir.'))
    } catch (e) {
      setError(e?.response?.data?.message || 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  // El mes de inicio solo se elige al crear un gasto fijo; al editar aplica desde el mes abierto
  const choosesStart = Boolean(form?.recurring && !form.id)

  const save = (event) => {
    event.preventDefault()
    const amount = parseAmount(form.amount, form.currency)
    if (!form.name.trim()) return setError('Escribe el nombre del gasto')
    if (!(amount > 0)) return setError('El valor debe ser mayor que cero')
    const payload = { name: form.name.trim(), amount, currency: form.currency, month: choosesStart ? form.start : current.key }
    return run(() => (form.id
      ? http.putData(PATH, form.id, payload)
      : http.postData(PATH, { ...payload, recurring: form.recurring })))
  }

  const remove = async (expense) => {
    const stops = expense.recurring && expense.startMonth < current.key
    const ok = await confirmAlert(
      'Quitar gasto',
      stops
        ? `«${expense.name}» dejará de contar desde ${current.longLabel}. Los meses anteriores no cambian.`
        : `«${expense.name}» se borrará.`,
      'Sí, quitar',
      'Cancelar',
      'warning',
    )
    if (ok) run(() => http.deleteData(PATH, `${expense.id}?month=${current.key}`))
  }

  const renderForm = () => (
    <Box component="form" onSubmit={save} sx={{ py: 1 }}>
      <Stack direction="row" spacing={1}>
        <TextField
          size="small" label="Nombre" autoFocus fullWidth value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 80 } }}
        />
        <TextField
          size="small" label="Valor" value={form.amount} sx={{ width: 150, flexShrink: 0 }}
          onChange={(e) => setForm({ ...form, amount: formatInput(e.target.value, form.currency) })}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        />
        <TextField
          select size="small" label="Moneda" value={form.currency} sx={{ width: 92, flexShrink: 0 }}
          onChange={(e) => setForm({ ...form, currency: e.target.value, amount: '' })}
        >
          <MenuItem value="COP">COP</MenuItem>
          <MenuItem value="USD">USD</MenuItem>
        </TextField>
      </Stack>
      {choosesStart && (
        <TextField
          select size="small" label="Desde" fullWidth value={form.start} sx={{ mt: 1.5 }}
          onChange={(e) => setForm({ ...form, start: e.target.value })}
        >
          {months.map((m) => <MenuItem key={m.key} value={m.key}>{m.longLabel}</MenuItem>)}
        </TextField>
      )}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          {choosesStart && 'Cuenta todos los meses desde el que elijas.'}
          {form.recurring && form.id && `El cambio aplica desde ${current.longLabel}.`}
          {!form.recurring && `Cuenta solo en ${current.longLabel}.`}
          {form.currency === 'USD' && ' Se convierte a pesos con la tasa de hoy.'}
        </Typography>
        <Button size="small" onClick={() => setForm(null)} disabled={saving}>Cancelar</Button>
        <Button size="small" type="submit" variant="contained" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </Stack>
    </Box>
  )

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <span>Gastos<Help label="Gastos"
          es="Al guardar un gasto en dólares se fija su valor en pesos con la tasa disponible. El mínimo por gasto es 1 COP y el máximo es 1.000 millones de COP."
          en="Saving a USD expense fixes its COP value at the available rate. Each expense has a minimum of 1 COP and a maximum of 1 billion COP." /></span>
        <IconButton size="small" onClick={onClose} aria-label="Cerrar"><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent>
        <TextField
          select size="small" label="Mes" fullWidth value={current.key} sx={{ mt: 1, mb: 2 }}
          onChange={(e) => { setMonth(e.target.value); setForm(null); setError('') }}
        >
          {[...months].reverse().map((m) => <MenuItem key={m.key} value={m.key}>{m.longLabel}</MenuItem>)}
        </TextField>

        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}

        {sections.map(({ recurring, title, add }) => (
          <Box key={title} sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {title}
              {recurring
                ? <Help label={title}
                  es="El gasto se repite desde el mes que elijas. Por defecto empieza en el primer mes del gráfico. Editarlo o quitarlo afecta al mes abierto y a los siguientes, conservando los anteriores."
                  en="The expense repeats from the chosen month, by default the first month on the chart. Editing or removing it affects the selected month and later months, keeping earlier months unchanged." />
                : <Help label={title}
                  es="Este gasto se descuenta una sola vez en el mes elegido. Úsalo, por ejemplo, para una compra puntual de equipo."
                  en="This expense is deducted once in the selected month. Use it for one-time purchases such as equipment." />}
            </Typography>
            {active.filter((e) => Boolean(e.recurring) === recurring).map((e) => (form?.id === e.id ? (
              <React.Fragment key={e.id}>{renderForm()}</React.Fragment>
            ) : (
              <Stack key={e.id} direction="row" alignItems="center" sx={{ py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="body2" noWrap sx={{ flex: 1 }}>{e.name}</Typography>
                <Typography variant="body2" sx={{ mr: 1 }}>
                  {formatCop(e.amountCop)}
                  {e.currency === 'USD' && ` (US$ ${e.amountOriginal})`}
                </Typography>
                <IconButton
                  size="small" aria-label={`Editar ${e.name}`} disabled={saving}
                  onClick={() => openForm({ id: e.id, recurring, name: e.name, currency: e.currency, amount: formatInput(e.amountOriginal, e.currency) })}
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" aria-label={`Quitar ${e.name}`} disabled={saving} onClick={() => remove(e)}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Stack>
            )))}
            {form && !form.id && form.recurring === recurring ? renderForm() : (
              <Button size="small" startIcon={<AddIcon />} onClick={() => openForm({ recurring })} disabled={saving}>{add}</Button>
            )}
          </Box>
        ))}

        <Stack direction="row" justifyContent="space-between">
          <Typography fontWeight={600}>Meta de {current.longLabel}<Help label={`Meta de ${current.longLabel}`}
            es="Ventas necesarias para cubrir los gastos fijos vigentes y los gastos puntuales de este mes. La meta solo incluye los gastos que registraste."
            en="Sales needed to cover active recurring expenses and one-time costs for this month. The target only includes expenses you recorded." /></Typography>
          <Typography fontWeight={600}>{formatCop(current.expenses)}</Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
