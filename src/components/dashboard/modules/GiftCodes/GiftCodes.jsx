'use client';
import React, { useState, useEffect, useRef } from 'react';
import HttpService from '@/services/HttpService';
import { successAlert, errorAlert, confirmAlert } from '@/helpers/alerts';
import Help from '@/components/dashboard/DashboardHelp';
import useResolvedLanguage from '@/hooks/useResolvedLanguage';
import './GiftCodes.scss';

const DOMAIN = process.env.NEXT_PUBLIC_SITE_URL || 'https://stlgratis.com';

export default function GiftCodes() {
  const en = useResolvedLanguage() === 'en';
  const t = (es, english) => en ? english : es;
  const http = new HttpService();
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(null);
  const copyTimer = useRef(null);

  // Form state
  const [form, setForm] = useState({
    code: '',
    days: 3,
    maxUses: 1,
    expiresAt: '',
    note: '',
    autoGenerate: true,
  });

  const loadCodes = async () => {
    try {
      setLoading(true);
      const res = await http.getData('/admin/gift-codes');
      setCodes(Array.isArray(res?.data?.items) ? res.data.items : []);
    } catch (e) {
      console.error('Error loading gift codes:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCodes(); }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.days || Number(form.days) <= 0) {
      await errorAlert('Error', 'Days must be greater than 0');
      return;
    }
    if (!form.autoGenerate && !form.code.trim()) {
      await errorAlert('Error', 'Enter a code or enable auto-generate');
      return;
    }

    try {
      setSaving(true);
      await http.postData('/admin/gift-codes', {
        code: form.autoGenerate ? '' : form.code.trim(),
        days: Number(form.days),
        maxUses: Number(form.maxUses) || 1,
        expiresAt: form.expiresAt || null,
        note: form.note || null,
      });
      await successAlert('Created!', 'Gift code created successfully');
      setForm({ code: '', days: 3, maxUses: 1, expiresAt: '', note: '', autoGenerate: true });
      await loadCodes();
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'Could not create code');
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async (item) => {
    try {
      await http.patchData('/admin/gift-codes', item.id, { isActive: !item.isActive });
      await loadCodes();
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'Could not update');
    }
  };

  const onDelete = async (item) => {
    const ok = await confirmAlert(
      'Delete code',
      `Are you sure you want to delete "${item.code}"? This will also delete all redemption records.`,
      'Delete', 'Cancel', 'warning'
    );
    if (!ok) return;
    try {
      await http.deleteData('/admin/gift-codes', item.id);
      await successAlert('Deleted', 'Code deleted successfully');
      await loadCodes();
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'Could not delete');
    }
  };

  const copyUrl = async (code) => {
    const url = `${DOMAIN}/register?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyFeedback(code);
    } catch {
      setCopyFeedback(null);
    }
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyFeedback(null), 2000);
  };

  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  const getStatus = (item) => {
    if (!item.isActive) return { label: t('Inactivo', 'Inactive'), cls: 'is-inactive' };
    if (item.expiresAt && new Date() > new Date(item.expiresAt)) return { label: t('Vencido', 'Expired'), cls: 'is-expired' };
    if (item.usedCount >= item.maxUses) return { label: t('Agotado', 'Used up'), cls: 'is-used' };
    return { label: t('Activo', 'Active'), cls: 'is-active' };
  };

  return (
    <div className="gift-codes-module">
      {/* ─── Create Form ─── */}
      <section className="gc-card gc-create">
        <h3>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          {t('Crear código de regalo', 'Create Gift Code')}
          <Help label={t('Crear código de regalo', 'Create Gift Code')}
            es="Ofrece días de acceso Premium gratis. Tras crear el código, copia el enlace de la tabla y compártelo con quienes quieras invitar."
            en="Offer free days of Premium access. Once you create the code, copy its link from the table and share it with the people you want to invite." />
        </h3>
        <form onSubmit={onSubmit} className="gc-form">
          <div className="gc-form-row">
            <label className="gc-toggle-label">
              <input
                type="checkbox"
                checked={form.autoGenerate}
                onChange={(e) => setForm((v) => ({ ...v, autoGenerate: e.target.checked, code: '' }))}
              />
              {t('Generar código automáticamente', 'Auto-generate code')}
            </label>
            <Help label={t('Generar código automáticamente', 'Auto-generate code')}
              es="El sistema crea un código único que empieza por STL-. Desmarca la casilla si quieres escribir uno fácil de recordar."
              en="The system creates a unique code starting with STL-. Uncheck this box to choose your own memorable code." />
          </div>

          {!form.autoGenerate && (
            <div className="gc-field">
              <span><label htmlFor="gift-code">{t('Código', 'Code')}</label>
                <Help label={t('Código', 'Code')}
                  es="Elige un código que aún no exista. Se guarda en mayúsculas y será visible en el enlace de registro."
                  en="Choose a code that does not already exist. It is saved in uppercase and visible in the registration link." />
              </span>
              <input
                id="gift-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm((v) => ({ ...v, code: e.target.value.toUpperCase() }))}
                placeholder={t('Ej. TIKTOK3DIAS', 'e.g. TIKTOK3DAYS')}
                maxLength={30}
              />
            </div>
          )}

          <div className="gc-form-row gc-form-row-2col">
            <div className="gc-field">
              <span><label htmlFor="gift-days">{t('Días Premium', 'Premium days')}</label>
                <Help label={t('Días Premium', 'Premium days')}
                  es="Los días empiezan al canjear el código. Si la cuenta ya tiene Premium activo, se suman al final de su período actual."
                  en="Days start when the code is redeemed. For accounts with active Premium access, the extra days extend the current period." />
              </span>
              <input
                id="gift-days"
                type="number"
                min={1}
                max={365}
                value={form.days}
                onChange={(e) => setForm((v) => ({ ...v, days: e.target.value }))}
                required
              />
            </div>
            <div className="gc-field">
              <span><label htmlFor="gift-max-uses">{t('Usos máximos', 'Max uses')}</label>
                <Help label={t('Usos máximos', 'Max uses')}
                  es="Límite total de cuentas que pueden canjear este código. Con un límite de 10, hasta 10 cuentas distintas pueden usarlo una vez cada una."
                  en="Total number of accounts that can redeem this code. A limit of 10 lets up to 10 different accounts redeem it once each." />
              </span>
              <input
                id="gift-max-uses"
                type="number"
                min={1}
                max={100000}
                value={form.maxUses}
                onChange={(e) => setForm((v) => ({ ...v, maxUses: e.target.value }))}
              />
            </div>
          </div>

          <div className="gc-form-row gc-form-row-2col">
            <div className="gc-field">
              <span><label htmlFor="gift-expiry">{t('Vencimiento (opcional)', 'Expires at (optional)')}</label>
                <Help label={t('Vencimiento', 'Expires at')}
                  es="El canje cierra a las 00:00 UTC de la fecha elegida. Si eliges el 10 de mayo, en Colombia vence el 9 de mayo a las 7 p. m. Deja el campo vacío para no fijar fecha límite."
                  en="Redemption closes at 00:00 UTC on the selected date. Choosing May 10 means the code expires at 7 p.m. on May 9 in Colombia. Leave blank for no deadline." />
              </span>
              <input
                id="gift-expiry"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((v) => ({ ...v, expiresAt: e.target.value }))}
              />
            </div>
            <div className="gc-field">
              <span><label htmlFor="gift-note">{t('Nota (opcional)', 'Note (optional)')}</label>
                <Help label={t('Nota', 'Note')}
                  es="Anota para qué creaste el código o dónde lo compartiste. La nota queda en el panel y no aparece en el enlace."
                  en="Record why you created this code or where you shared it. The note stays in the dashboard and is left out of the link." />
              </span>
              <input
                id="gift-note"
                type="text"
                value={form.note}
                onChange={(e) => setForm((v) => ({ ...v, note: e.target.value }))}
                placeholder={t('Ej. Campaña de TikTok de mayo', 'e.g. May TikTok campaign')}
              />
            </div>
          </div>

          <button className="gc-submit" type="submit" disabled={saving}>
            {saving ? t('Creando...', 'Creating...') : t('Crear código de regalo', 'Create Gift Code')}
          </button>
        </form>
      </section>

      {/* ─── Codes List ─── */}
      <section className="gc-card gc-list">
        <h3>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          {t('Códigos de regalo', 'Gift Codes')} ({codes.length})
          <Help label={t('Códigos de regalo', 'Gift Codes')}
            es="El total incluye códigos activos, inactivos, vencidos y agotados. Al final de la tabla puedes consultar hasta 20 canjes recientes entre todos los códigos."
            en="The total includes active, inactive, expired and fully used codes. Below the table you can review up to 20 recent redemptions across all codes." />
        </h3>

        {loading && <p className="gc-loading">{t('Cargando...', 'Loading...')}</p>}
        {!loading && codes.length === 0 && <p className="gc-empty">{t('Aún no hay códigos de regalo. Crea uno arriba.', 'No gift codes yet. Create one above!')}</p>}

        {!loading && codes.length > 0 && (
          <div className="gc-table-wrap">
            <table className="gc-table">
              <thead>
                <tr>
                  <th>{t('Código', 'Code')}</th>
                  <th>{t('Días', 'Days')}</th>
                  <th>{t('Usos', 'Uses')} <Help label={t('Usos', 'Uses')}
                    es="Canjes realizados sobre el límite total. Si ves 2/10, quedan ocho canjes mientras el código siga activo y vigente."
                    en="Redemptions so far out of the total allowed. A value of 2/10 means eight redemptions remain while the code is active and valid." /></th>
                  <th>{t('Vence', 'Expires')} <Help label={t('Vence', 'Expires')}
                    es="Fecha de cierre del canje en tu zona horaria. El símbolo ∞ indica que no hay fecha límite. Los días ya otorgados se conservan."
                    en="Redemption deadline in your local time zone. The ∞ symbol means there is no deadline. Days already granted are kept." /></th>
                  <th>{t('Estado', 'Status')} <Help label={t('Estado', 'Status')}
                    es="Solo se puede canjear un código activo. Inactivo indica una pausa manual, vencido significa que pasó la fecha y agotado indica que se usaron todos los cupos."
                    en="Only active codes can be redeemed. Inactive means manually paused, expired means the deadline passed and used up means the redemption limit was reached." /></th>
                  <th>{t('Nota', 'Note')}</th>
                  <th>URL <Help label="URL"
                    es="Copia el enlace de registro que incluye este código. Tú decides dónde compartirlo. Copiarlo no consume un uso."
                    en="Copy a registration link that includes this code. You choose where to share it. Copying the link does not use a redemption." /></th>
                  <th>{t('Acciones', 'Actions')} <Help label={t('Acciones', 'Actions')}
                    es="ON y OFF permiten reanudar o pausar los canjes sin cambiar el vencimiento ni los usos. El botón ✕ elimina el código y su historial de canjes."
                    en="ON and OFF resume or pause redemptions without changing the deadline or usage count. The ✕ button deletes the code and its redemption history." /></th>
                </tr>
              </thead>
              <tbody>
                {codes.map((item) => {
                  const status = getStatus(item);
                  return (
                    <tr key={item.id}>
                      <td className="gc-code-cell">
                        <code>{item.code}</code>
                      </td>
                      <td>{item.days}d</td>
                      <td>
                        <span className={item.usedCount >= item.maxUses ? 'gc-uses-full' : ''}>
                          {item.usedCount}/{item.maxUses}
                        </span>
                      </td>
                      <td>
                        {item.expiresAt
                          ? new Date(item.expiresAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '∞'}
                      </td>
                      <td>
                        <span className={`gc-status ${status.cls}`}>{status.label}</span>
                      </td>
                      <td className="gc-note-cell">{item.note || '-'}</td>
                      <td>
                        <button
                          className={`gc-copy-btn ${copyFeedback === item.code ? 'copied' : ''}`}
                          onClick={() => copyUrl(item.code)}
                          title={`${DOMAIN}/register?code=${item.code}`}
                        >
                          {copyFeedback === item.code ? t('✓ Copiado', '✓ Copied') : t('Copiar URL', 'Copy URL')}
                        </button>
                      </td>
                      <td className="gc-actions-cell">
                        <button
                          className={`gc-toggle-btn ${item.isActive ? 'is-on' : 'is-off'}`}
                          onClick={() => onToggle(item)}
                          title={item.isActive ? t('Desactivar', 'Deactivate') : t('Activar', 'Activate')}
                        >
                          {item.isActive ? 'ON' : 'OFF'}
                        </button>
                        <button className="gc-delete-btn" onClick={() => onDelete(item)} title={t('Eliminar', 'Delete')}>
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Redemption details expandable */}
        {!loading && codes.filter((c) => c.redemptions?.length > 0).length > 0 && (
          <details className="gc-redemptions-block">
            <summary>{t('Canjes recientes', 'Recent redemptions')}</summary>
            <div className="gc-redemptions-list">
              {codes
                .filter((c) => c.redemptions?.length > 0)
                .flatMap((c) =>
                  c.redemptions.map((r) => ({
                    ...r,
                    codeName: c.code,
                  }))
                )
                .sort((a, b) => new Date(b.redeemedAt) - new Date(a.redeemedAt))
                .slice(0, 20)
                .map((r) => (
                  <div key={r.id} className="gc-redemption-row">
                    <code>{r.codeName}</code>
                    <span>{r.user?.email || `User #${r.userId}`}</span>
                    <span>{r.daysGiven}d</span>
                    <span>{new Date(r.redeemedAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
