import { useEffect, useMemo, useState } from 'react'
import { formatCurrency } from '../utils/formatters'
import { previewShares } from '../utils/billPreview'
import { createUtilityBillMessage } from '../utils/utilityBillMessage'
import WhatsAppMessage from '../components/WhatsAppMessage'
import UiIcon from '../components/UiIcon'
import { fetchMonthBills } from '../services/categoryBillService'
import { fetchMonthDiscount } from '../services/discountService'
import { fetchBalances } from '../services/financialService'

const statusLabels = {
  pending: 'Pending',
  sending: 'Processing — check status',
  sent: 'Accepted by WhatsApp',
  failed: 'Failed',
  unknown: 'Check with WhatsApp',
}

const readings = [
  ['electricityPreviousDate', 'Previous electricity date', 'date'],
  ['electricityPreviousReading', 'Previous electricity reading', 'number'],
  ['electricityCurrentDate', 'Current electricity date', 'date'],
  ['electricityCurrentReading', 'Current electricity reading', 'number'],
  ['waterReading1Date', 'Water reading date 1', 'date'],
  ['waterReading1Value', 'Water reading 1', 'number'],
  ['waterReading2Date', 'Water reading date 2', 'date'],
  ['waterReading2Value', 'Water reading 2', 'number'],
  ['waterReading3Date', 'Water reading date 3', 'date'],
  ['waterReading3Value', 'Water reading 3', 'number'],
]

export default function BillingPage({
  selectedMonth,
  billForm,
  billPreviewTotal,
  dashboard,
  monthLabel,
  netBillPreviewTotal,
  onSubmit,
  savingBill,
  setBillForm,
  suggestedShare,
  loading,
  sendingMessages,
  onSendMessages,
  canEdit,
  onNavigate,
}) {
  const locked = Boolean(dashboard.bill)
  const currentMonth = selectedMonth || dashboard.month || billForm.month || ''
  const [yearStr, monthStr] = currentMonth.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(monthStr, 10)

  // Monthly Bills Auto-fill & Financial Balances state
  const [categoryBills, setCategoryBills] = useState([])
  const [monthDiscount, setMonthDiscount] = useState(null)
  const [memberBalances, setMemberBalances] = useState([])
  const [autoFillNotice, setAutoFillNotice] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  // Fetch Category Bills, Discounts, and Balances for the month
  useEffect(() => {
    let active = true
    if (!year || !month) return

    Promise.all([
      fetchMonthBills(year, month).catch(() => []),
      fetchMonthDiscount(year, month).catch(() => null),
      fetchBalances(year, month).catch(() => []),
    ]).then(([bills, discount, balances]) => {
      if (!active) return
      const catBills = Array.isArray(bills) ? bills : []
      const balList = Array.isArray(balances) ? balances : []
      setCategoryBills(catBills)
      setMonthDiscount(discount)
      setMemberBalances(balList)

      if (!locked) {
        const elec = catBills
          .filter((b) => b.category === 'electricity')
          .reduce((sum, b) => sum + (Number(b.totalAmount || b.total_amount) || 0), 0)
        const water = catBills
          .filter((b) => b.category === 'water')
          .reduce((sum, b) => sum + (Number(b.totalAmount || b.total_amount) || 0), 0)
        const disc = Number(discount?.totalDiscount || discount?.total_discount || 0)

        setBillForm((curr) => {
          const updates = {}
          let shouldUpdate = false
          if (elec > 0 && (!curr.electricity || Number(curr.electricity) === 0)) {
            updates.electricity = String(elec)
            shouldUpdate = true
          }
          if (water > 0 && (!curr.water || Number(curr.water) === 0)) {
            updates.water = String(water)
            shouldUpdate = true
          }
          if (disc > 0 && (!curr.sharedCredit || Number(curr.sharedCredit) === 0)) {
            updates.sharedCredit = String(disc)
            shouldUpdate = true
          }
          return shouldUpdate ? { ...curr, ...updates } : curr
        })
      }
    })

    return () => {
      active = false
    }
  }, [year, month, locked, setBillForm])

  // Compute sums from Category Bills
  const elecCategoryTotal = useMemo(() => {
    return categoryBills
      .filter((b) => b.category === 'electricity')
      .reduce((sum, b) => sum + (Number(b.totalAmount || b.total_amount) || 0), 0)
  }, [categoryBills])

  const waterCategoryTotal = useMemo(() => {
    return categoryBills
      .filter((b) => b.category === 'water')
      .reduce((sum, b) => sum + (Number(b.totalAmount || b.total_amount) || 0), 0)
  }, [categoryBills])

  const discountTotal = useMemo(() => {
    return Number(monthDiscount?.totalDiscount || monthDiscount?.total_discount || 0)
  }, [monthDiscount])

  function handleManualAutoFill() {
    setBillForm((curr) => ({
      ...curr,
      electricity: elecCategoryTotal > 0 ? String(elecCategoryTotal) : curr.electricity,
      water: waterCategoryTotal > 0 ? String(waterCategoryTotal) : curr.water,
      sharedCredit: discountTotal > 0 ? String(discountTotal) : curr.sharedCredit,
    }))
    setAutoFillNotice(
      `Re-synced with Monthly Bills: Electricity (${formatCurrency(elecCategoryTotal)}), Water (${formatCurrency(waterCategoryTotal)})${discountTotal > 0 ? `, Shared Credit (${formatCurrency(discountTotal)})` : ''}`,
    )
  }

  // Map member balances for arrears lookup
  const balancesMap = useMemo(() => {
    const map = new Map()
    if (Array.isArray(memberBalances)) {
      memberBalances.forEach((row) => {
        map.set(String(row.residentId || row._id), row)
      })
    }
    return map
  }, [memberBalances])

  function getMemberArrears(userId) {
    const bal = balancesMap.get(String(userId))
    if (bal != null) {
      return Number(bal.previousOutstanding != null ? bal.previousOutstanding : bal.remainingBalance || 0)
    }
    const u = dashboard.users.find((user) => String(user.id) === String(userId))
    return Number(u?.previousArrears || 0)
  }

  // Calculate shares + arrears + individual WhatsApp messages
  const rawShares = previewShares(netBillPreviewTotal, dashboard.users, billForm.residentIds)
  const shares = rawShares.map((person) => {
    const bal = balancesMap.get(String(person.id))
    const arrears = Number(bal?.previousOutstanding != null ? bal.previousOutstanding : bal?.remainingBalance || person.previousArrears || 0)
    const discount = Number(bal?.discount || 0)
    const paid = Number(bal?.totalPaidAmount || 0)
    const totalToPay = Math.max(0, Math.round((person.amount + arrears - discount - paid) * 100) / 100)
    const notice = createUtilityBillMessage({
      monthLabel,
      electricity: billForm.electricity,
      water: billForm.water,
      memberCount: rawShares.length || 1,
      share: person.amount,
      previousArrears: arrears,
      discount,
      paidAmount: paid,
      finalAmount: totalToPay,
      sharedCredit: billForm.sharedCredit,
      dueDate: billForm.dueDate,
    })
    return {
      ...person,
      arrears,
      totalToPay,
      noticeMessage: notice.message,
      noticeParams: notice.template_parameters,
    }
  })

  const sharesMap = new Map()
  shares.forEach((s) => sharesMap.set(s.id, s))

  const update = (key, value) => setBillForm((current) => ({ ...current, [key]: value }))
  const toggle = (id) =>
    setBillForm((current) => ({
      ...current,
      residentIds: current.residentIds.includes(id)
        ? current.residentIds.filter((value) => value !== id)
        : [...current.residentIds, id],
    }))

  const retryable = dashboard.allocations.some((row) => {
    const notice = dashboard.notifications.find((item) => item.residentId === row.userId)
    return !notice || ['pending', 'failed'].includes(notice.status)
  })

  // Format clean WhatsApp phone number (Sri Lanka 94 prefix)
  function formatWhatsAppPhone(phone) {
    let clean = (phone || '').replace(/\D/g, '')
    if (clean.startsWith('0') && clean.length === 10) {
      clean = '94' + clean.slice(1)
    }
    return clean
  }

  function handleSendWhatsApp(person) {
    const targetPhone = formatWhatsAppPhone(person.phone)
    const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(person.noticeMessage)}`
    window.open(url, '_blank')
  }

  function handleCopyNotice(person) {
    navigator.clipboard.writeText(person.noticeMessage)
    setCopiedId(person.id)
    setTimeout(() => setCopiedId(null), 2500)
  }

  const firstShare = shares[0]
  const sample = firstShare ? firstShare.noticeMessage : 'Select residents to preview their WhatsApp bill notice.'

  return (
    <section className="billing-flow">
      <div className="billing-flow-steps" aria-label="Monthly billing steps">
        <span><b>1</b> Add monthly bills</span>
        <span><b>2</b> Choose residents</span>
        <span><b>3</b> Share on WhatsApp</span>
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <p className="panel-kicker">{locked ? 'Saved monthly bill' : 'Create a monthly bill'}</p>
            <h2>{monthLabel}</h2>
          </div>
          <div className="metric-chip">
            <span>{locked ? 'Saved total' : 'Total to split'}</span>
            <strong>{formatCurrency(netBillPreviewTotal)}</strong>
          </div>
        </div>

        {locked && (
          <p className="bill-lock-note">
            This month is saved. Amounts and residents are locked so messages and payments keep the same bill details.
          </p>
        )}

        {/* Auto-fill banner from Monthly Bills menu */}
        {(elecCategoryTotal > 0 || waterCategoryTotal > 0 || discountTotal > 0) && (
          <div className="autofill-banner">
            <div className="autofill-banner-left">
              <span className="autofill-badge">
                <UiIcon name="bolt" /> Monthly Bills Detected
              </span>
              <div className="autofill-values">
                {elecCategoryTotal > 0 && (
                  <span>Electricity: <strong>{formatCurrency(elecCategoryTotal)}</strong></span>
                )}
                {waterCategoryTotal > 0 && (
                  <span>Water: <strong>{formatCurrency(waterCategoryTotal)}</strong></span>
                )}
                {discountTotal > 0 && (
                  <span>Shared Credit: <strong>{formatCurrency(discountTotal)}</strong></span>
                )}
              </div>
            </div>
            {!locked && canEdit && (
              <button
                type="button"
                className="autofill-btn"
                onClick={handleManualAutoFill}
                title="Populate Electricity, Water, and Shared Credit from Monthly Bills"
              >
                <UiIcon name="refresh" />
                <span>Auto-fill from Monthly Bills</span>
              </button>
            )}
          </div>
        )}

        {autoFillNotice && (
          <p style={{ color: '#15803d', fontSize: '0.8rem', marginTop: '-10px', marginBottom: '14px' }}>
            ✓ {autoFillNotice}
          </p>
        )}

        <form onSubmit={onSubmit}>
          <fieldset className="stacked-form bill-fieldset" disabled={loading || savingBill || locked || !canEdit}>
            <div className="field-grid bill-amount-fields">
              <label className="field">
                <span>Electricity bill (LKR)</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={billForm.electricity}
                  onChange={(event) => update('electricity', event.target.value)}
                />
              </label>

              <label className="field">
                <span>Water bill (LKR)</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={billForm.water}
                  onChange={(event) => update('water', event.target.value)}
                />
              </label>

              <label className="field">
                <span>Shared credit (LKR)</span>
                <input
                  required
                  type="number"
                  min="0"
                  max={billPreviewTotal}
                  step="0.01"
                  value={billForm.sharedCredit}
                  onChange={(event) => update('sharedCredit', event.target.value)}
                />
              </label>

              <label className="field">
                <span>Payment due date</span>
                <input
                  type="date"
                  value={billForm.dueDate}
                  onChange={(event) => update('dueDate', event.target.value)}
                />
              </label>
            </div>

            {/* Resident Selection Section */}
            <section className="form-section">
              <div className="panel-head">
                <div>
                  <h3>Who stayed this month?</h3>
                  <p className="form-hint">
                    Select everyone sharing this bill. Each selected person pays an equal share plus their remaining arrears.
                  </p>
                </div>
                <span className="selection-count">{billForm.residentIds.length} selected</span>
              </div>

              {!locked && dashboard.users.filter((u) => u.status === 'active').length > 0 && (
                <div className="selection-actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() =>
                      update(
                        'residentIds',
                        dashboard.users.filter((u) => u.status === 'active').map((user) => user.id),
                      )
                    }
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => update('residentIds', [])}
                  >
                    Clear selection
                  </button>
                </div>
              )}

              {dashboard.users.filter((u) => u.status === 'active').length === 0 ? (
                <div className="empty-state">
                  <h3>Add residents first</h3>
                  <p>Each resident needs a name and a WhatsApp phone number.</p>
                  <button className="ghost-button" type="button" onClick={() => onNavigate('users')}>
                    Add residents
                  </button>
                </div>
              ) : (
                <div className="resident-selection">
                  {dashboard.users
                    .filter((u) => u.status === 'active')
                    .map((user) => {
                      const isSelected = billForm.residentIds.includes(user.id)
                      const shareData = sharesMap.get(user.id)
                      const arrears = shareData ? shareData.arrears : getMemberArrears(user.id)

                      return (
                        <div
                          key={user.id}
                          className={`resident-choice${isSelected ? ' is-selected' : ''}`}
                        >
                          <div className="resident-choice-main" onClick={() => !locked && toggle(user.id)}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={locked}
                              onChange={() => toggle(user.id)}
                            />
                            <span>
                              <strong>{user.fullName}</strong>
                              <small>
                                {user.roomNumber ? `Room ${user.roomNumber} · ` : ''}
                                {user.phone}
                              </small>
                            </span>
                          </div>

                          {/* Member Financial Breakdown and Direct WhatsApp action */}
                          {isSelected && shareData && (
                            <div className="resident-choice-finances">
                              <div className="finances-breakdown">
                                <span className="pill-share">Share: {formatCurrency(shareData.amount)}</span>
                                {arrears > 0 && (
                                  <span className="pill-arrears">
                                    Arrears: +{formatCurrency(arrears)}
                                  </span>
                                )}
                                <span className="pill-total">
                                  Total: {formatCurrency(shareData.totalToPay)}
                                </span>
                              </div>

                              <div className="resident-direct-actions">
                                <button
                                  type="button"
                                  className="btn-direct-wa"
                                  title="Send prefilled WhatsApp notice directly to this resident"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleSendWhatsApp(shareData)
                                  }}
                                >
                                  <UiIcon name="chat" />
                                  <span>WhatsApp</span>
                                </button>

                                <button
                                  type="button"
                                  className={`btn-direct-copy${copiedId === user.id ? ' is-copied' : ''}`}
                                  title="Copy notice text"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleCopyNotice(shareData)
                                  }}
                                >
                                  <span>{copiedId === user.id ? '✓ Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              )}
            </section>

            <details className="meter-details">
              <summary>Meter readings & notes (optional)</summary>
              <div className="field-grid reading-grid">
                {readings.map(([key, label, type]) => (
                  <label className="field" key={key}>
                    <span>{label}</span>
                    <input
                      type={type}
                      min={type === 'number' ? '0' : undefined}
                      step={type === 'number' ? '0.01' : undefined}
                      value={billForm[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <label className="field">
                <span>Notes</span>
                <textarea
                  rows="3"
                  value={billForm.notes}
                  onChange={(event) => update('notes', event.target.value)}
                />
              </label>
            </details>

            {/* Split Review & WhatsApp Message Preview */}
            {!locked && (
              <div className="split-review">
                <div>
                  <span>Equal share · {shares.length} residents</span>
                  <strong>
                    {formatCurrency(suggestedShare)}
                    <small> / person</small>
                  </strong>
                  <p>Any remaining cents are distributed so all shares add up exactly to the bill total.</p>
                  <ul className="share-preview">
                    {shares.map((person) => (
                      <li key={person.id}>
                        <span>{person.fullName}</span>
                        <span>
                          {person.arrears > 0 && (
                            <small style={{ color: '#b45309', marginRight: '6px' }}>
                              (+{formatCurrency(person.arrears)} arrears)
                            </small>
                          )}
                          <b>{formatCurrency(person.totalToPay)}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="whatsapp-preview">
                  <span>
                    WhatsApp message preview
                    {firstShare ? ` · ${firstShare.fullName}` : ''}
                  </span>
                  <WhatsAppMessage message={sample} />
                  <small>
                    Previous arrears / remaining balance is dynamically added to each resident&apos;s final total to pay.
                  </small>
                </div>
              </div>
            )}

            {!locked && (
              <div className="bill-submit-area">
                <label className="send-toggle">
                  <input
                    type="checkbox"
                    checked={billForm.sendNotifications}
                    onChange={(event) => update('sendNotifications', event.target.checked)}
                  />
                  <span>Send each resident their bill on WhatsApp when saving</span>
                </label>
                {!dashboard.delivery.ready && (
                  <p className="delivery-note">
                    {dashboard.delivery.reason || 'Checking WhatsApp availability…'}
                  </p>
                )}
                <div className="form-footer">
                  <p>Review the residents and amounts before saving. Saved monthly bills are final.</p>
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={!shares.length || savingBill}
                  >
                    {savingBill
                      ? 'Saving & processing…'
                      : billForm.sendNotifications
                      ? 'Save & send WhatsApp'
                      : 'Save bill & messages'}
                  </button>
                </div>
              </div>
            )}
          </fieldset>
        </form>
      </article>

      {/* Individual WhatsApp Notices Panel for Selected Residents (Works both before and after save) */}
      {shares.length > 0 && !locked && (
        <article className="panel individual-notices-panel">
          <div className="panel-head">
            <div>
              <p className="panel-kicker">Individual WhatsApp Notices</p>
              <h2>Send notices to residents one by one</h2>
              <p className="form-hint">
                Send 🏠 Monthly Utility Bill – {monthLabel} with each member&apos;s remaining arrears to their WhatsApp.
              </p>
            </div>
          </div>

          <div className="table-shell">
            <table className="individual-table">
              <thead>
                <tr>
                  <th>Resident</th>
                  <th>WhatsApp Number</th>
                  <th>Current Share</th>
                  <th>Previous Arrears</th>
                  <th>Total to Pay</th>
                  <th>Send Notice (One by One)</th>
                  <th>Message Preview</th>
                </tr>
              </thead>
              <tbody>
                {shares.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{person.fullName}</strong>
                      <small className="table-secondary">{person.roomNumber && `Room ${person.roomNumber}`}</small>
                    </td>
                    <td>{person.phone || 'No phone'}</td>
                    <td>{formatCurrency(person.amount)}</td>
                    <td>
                      {person.arrears > 0 ? (
                        <span style={{ color: '#b45309', fontWeight: 600 }}>
                          +{formatCurrency(person.arrears)}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>Rs. 0.00</span>
                      )}
                    </td>
                    <td>
                      <strong style={{ color: '#047857' }}>{formatCurrency(person.totalToPay)}</strong>
                    </td>
                    <td>
                      <div className="action-buttons-cell">
                        <button
                          type="button"
                          className="btn-direct-wa"
                          onClick={() => handleSendWhatsApp(person)}
                        >
                          <UiIcon name="chat" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          className={`btn-direct-copy${copiedId === person.id ? ' is-copied' : ''}`}
                          onClick={() => handleCopyNotice(person)}
                        >
                          <span>{copiedId === person.id ? '✓ Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </td>
                    <td>
                      <details className="message-body">
                        <summary>View message</summary>
                        <WhatsAppMessage message={person.noticeMessage} />
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* Locked / Saved Bill Notices Table */}
      {locked && (
        <article className="panel message-panel">
          <div className="panel-head">
            <div>
              <p className="panel-kicker">WhatsApp bill notices</p>
              <h2>Each resident&apos;s share</h2>
              <p className="form-hint">
                Accepted means WhatsApp received the message request; phone delivery is not yet confirmed.
              </p>
            </div>
            <button
              type="button"
              className="primary-button"
              disabled={!canEdit || loading || sendingMessages || !retryable || !dashboard.delivery.ready}
              onClick={() => onSendMessages()}
            >
              {sendingMessages ? 'Processing messages…' : 'Send pending / retry failed'}
            </button>
          </div>

          {!dashboard.delivery.ready && <p className="delivery-note">{dashboard.delivery.reason}</p>}

          <div className="table-shell">
            <table>
              <thead>
                <tr>
                  <th>Resident</th>
                  <th>WhatsApp number</th>
                  <th>Bill share</th>
                  <th>Message status</th>
                  <th>Actions (One by One)</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.allocations.map((row) => {
                  const notice = dashboard.notifications.find((item) => item.residentId === row.userId)
                  const messageText = notice?.message || ''
                  const targetPhone = formatWhatsAppPhone(notice?.phone || row.phone)

                  return (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.fullName}</strong>
                        <small className="table-secondary">{row.roomNumber && `Room ${row.roomNumber}`}</small>
                      </td>
                      <td>{notice?.phone || row.phone}</td>
                      <td>{formatCurrency(row.shareAmount)}</td>
                      <td>
                        <span className={`status-pill ${notice?.status || 'pending'}`}>
                          {statusLabels[notice?.status || 'pending']}
                        </span>
                        {notice?.error && <small className="message-error">{notice.error}</small>}
                      </td>
                      <td>
                        <div className="action-buttons-cell">
                          {messageText && (
                            <button
                              type="button"
                              className="btn-direct-wa"
                              title="Open prefilled chat on WhatsApp Web / Mobile"
                              onClick={() => {
                                const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(messageText)}`
                                window.open(url, '_blank')
                              }}
                            >
                              <UiIcon name="chat" />
                              <span>WhatsApp</span>
                            </button>
                          )}
                          {(!notice || ['pending', 'failed'].includes(notice.status)) && (
                            <button
                              className="text-button"
                              type="button"
                              disabled={!canEdit || sendingMessages || !dashboard.delivery.ready}
                              onClick={() => onSendMessages(row.userId)}
                            >
                              Cloud API
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        {notice ? (
                          <details className="message-body">
                            <summary>View message</summary>
                            <WhatsAppMessage message={notice.message} />
                          </details>
                        ) : (
                          'Message will be prepared when sending.'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </section>
  )
}
