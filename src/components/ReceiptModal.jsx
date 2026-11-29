import { useEffect, useState } from 'react'
import UiIcon from './UiIcon'
import { formatCurrency } from '../utils/formatters'

function cleanWhatsAppPhone(phone) {
  let clean = (phone || '').replace(/\D/g, '')
  if (clean.startsWith('0') && clean.length === 10) {
    clean = '94' + clean.slice(1)
  }
  return clean
}

function generateWhatsAppReceiptMessage(receipt, formattedDate) {
  const memberName = receipt.memberName || receipt.residentName || 'Boarding Member'
  const room = receipt.roomNumber ? `Room ${receipt.roomNumber}` : 'N/A'
  const period =
    receipt.month && receipt.year
      ? `${String(receipt.month).padStart(2, '0')}/${receipt.year}`
      : 'Current Month'
  const method = (receipt.method || 'cash').replace('_', ' ').toUpperCase()
  const amountStr =
    receipt.amount != null
      ? Number(receipt.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '0.00'
  const balanceStr = (receipt.remainingBalance != null ? Number(receipt.remainingBalance) : 0).toLocaleString(
    'en-US',
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  )
  const status = (receipt.remainingBalance ?? 0) <= 0 ? 'FULLY PAID ✅' : 'PARTIALLY PAID ⏳'

  return [
    '🧾 *PAYMENT RECEIPT – ROOM 33 BOARDING*',
    '━━━━━━━━━━━━━━━━━━━━━',
    `📋 *Receipt No:* ${receipt.receiptNumber || 'N/A'}`,
    `📅 *Payment Date:* ${formattedDate}`,
    `👤 *Member Name:* ${memberName}`,
    `🚪 *Room:* ${room}`,
    `🗓️ *Billing Period:* ${period}`,
    '━━━━━━━━━━━━━━━━━━━━━',
    '💰 *AMOUNT RECEIVED:*',
    `*Rs. ${amountStr}*`,
    `💳 *Payment Method:* ${method}`,
    receipt.reference ? `🔖 *Reference:* ${receipt.reference}` : '',
    receipt.notes ? `📝 *Notes:* ${receipt.notes}` : '',
    '━━━━━━━━━━━━━━━━━━━━━',
    '📊 *Account Status:*',
    `📌 *Remaining Balance:* Rs. ${balanceStr}`,
    `📌 *Status:* ${status}`,
    '━━━━━━━━━━━━━━━━━━━━━',
    'Official Boarding House Payment Confirmation.',
    'Thank you for your payment! 🙏',
  ]
    .filter(Boolean)
    .join('\n')
}

export default function ReceiptModal({ receipt, onClose }) {
  const [phoneInput, setPhoneInput] = useState(receipt?.phoneNumber || receipt?.phone || '')
  const [copied, setCopied] = useState(false)
  const [showPhonePrompt, setShowPhonePrompt] = useState(false)

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!receipt) return null

  const formattedDate = receipt.paidDate
    ? new Date(receipt.paidDate).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleDateString('en-GB')

  const effectivePhone = phoneInput || receipt.phoneNumber || receipt.phone || ''

  function handleSendWhatsApp() {
    if (!effectivePhone) {
      setShowPhonePrompt(true)
      return
    }
    const cleanPhone = cleanWhatsAppPhone(effectivePhone)
    if (!cleanPhone) {
      setShowPhonePrompt(true)
      return
    }
    const message = generateWhatsAppReceiptMessage(receipt, formattedDate)
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
    window.open(url, '_blank')
  }

  function handleCopyWhatsAppMessage() {
    const message = generateWhatsAppReceiptMessage(receipt, formattedDate)
    navigator.clipboard.writeText(message)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  function handlePrint() {
    window.print()
  }

  function handleDownloadText() {
    const textContent = [
      '====================================================',
      '        ROOM 33 BOARDING HOUSE - PAYMENT RECEIPT    ',
      '====================================================',
      `Receipt No:       ${receipt.receiptNumber}`,
      `Date & Time:      ${formattedDate}`,
      `Resident Name:    ${receipt.memberName || receipt.residentName}`,
      `Room Number:      ${receipt.roomNumber || 'N/A'}`,
      `Phone Number:     ${effectivePhone || 'N/A'}`,
      `Billing Period:   ${receipt.month ? `${receipt.month}/${receipt.year}` : 'N/A'}`,
      '----------------------------------------------------',
      `Amount Paid:      Rs. ${receipt.amount?.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      `Payment Method:   ${(receipt.method || 'cash').toUpperCase()}`,
      `Reference No:     ${receipt.reference || 'N/A'}`,
      receipt.notes ? `Notes:            ${receipt.notes}` : '',
      '----------------------------------------------------',
      `Remaining Due:    Rs. ${(receipt.remainingBalance ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      `Payment Status:   ${(receipt.remainingBalance ?? 0) <= 0 ? 'FULLY PAID' : 'PARTIALLY PAID'}`,
      '====================================================',
      '          Thank you for your prompt payment!         ',
      '====================================================',
    ]
      .filter(Boolean)
      .join('\n')

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Receipt_${receipt.receiptNumber}.txt`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="receipt-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="receipt-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-modal-header no-print">
          <h3>Payment Receipt</h3>
          <button className="receipt-close-btn" type="button" onClick={onClose} aria-label="Close">
            <UiIcon name="close" />
          </button>
        </div>

        {/* Printable Receipt Paper */}
        <div className="receipt-paper">
          <div className="receipt-brand">
            <div className="receipt-logo">
              <UiIcon name="logo" />
            </div>
            <div className="receipt-brand-text">
              <h2>ROOM 33 BOARDING</h2>
              <p>Monthly Utility &amp; Expense Management</p>
            </div>
            <div className="receipt-badge-status">
              <span className={`status-pill ${(receipt.remainingBalance ?? 0) <= 0 ? 'paid' : 'partial'}`}>
                {(receipt.remainingBalance ?? 0) <= 0 ? 'PAID' : 'PARTIALLY PAID'}
              </span>
            </div>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-meta-grid">
            <div>
              <span className="receipt-label">Receipt Number</span>
              <strong className="receipt-value">{receipt.receiptNumber}</strong>
            </div>
            <div>
              <span className="receipt-label">Payment Date</span>
              <strong className="receipt-value">{formattedDate}</strong>
            </div>
            <div>
              <span className="receipt-label">Member Name</span>
              <strong className="receipt-value">{receipt.memberName || receipt.residentName}</strong>
            </div>
            <div>
              <span className="receipt-label">Room Number</span>
              <strong className="receipt-value">{receipt.roomNumber ? `Room ${receipt.roomNumber}` : 'N/A'}</strong>
            </div>
            {effectivePhone && (
              <div>
                <span className="receipt-label">WhatsApp Phone</span>
                <span className="receipt-value">{effectivePhone}</span>
              </div>
            )}
            {receipt.month && receipt.year && (
              <div>
                <span className="receipt-label">Billing Month</span>
                <span className="receipt-value">{`${String(receipt.month).padStart(2, '0')}/${receipt.year}`}</span>
              </div>
            )}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-amount-box">
            <span className="receipt-amount-label">AMOUNT RECEIVED</span>
            <strong className="receipt-amount-value">{formatCurrency(receipt.amount)}</strong>
            <span className="receipt-method">
              Paid via {(receipt.method || 'cash').replace('_', ' ').toUpperCase()}
            </span>
            {receipt.reference && <small className="receipt-reference">Ref: {receipt.reference}</small>}
          </div>

          {receipt.notes && (
            <div className="receipt-notes">
              <span className="receipt-label">Payment Note:</span>
              <p>{receipt.notes}</p>
            </div>
          )}

          <div className="receipt-summary-footer">
            <div className="receipt-footer-row">
              <span>Remaining Balance:</span>
              <strong>{formatCurrency(receipt.remainingBalance ?? 0)}</strong>
            </div>
          </div>

          <div className="receipt-footer-stamp">
            <p>Official Boarding House Payment Confirmation</p>
            <small>Thank you for settling your monthly bill!</small>
          </div>
        </div>

        {/* Inline Phone Input if member phone is missing or edit needed */}
        {((!receipt.phoneNumber && !receipt.phone) || showPhonePrompt) && (
          <div className="receipt-phone-prompt no-print">
            <label>
              <span>Member WhatsApp:</span>
              <input
                type="tel"
                placeholder="e.g. 0771234567 or +9477..."
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="receipt-btn receipt-btn--whatsapp"
              onClick={handleSendWhatsApp}
            >
              <UiIcon name="chat" /> Send
            </button>
          </div>
        )}

        {/* Modal Action Buttons matching Image Place */}
        <div className="receipt-modal-actions no-print">
          <button
            type="button"
            className="receipt-btn receipt-btn--whatsapp"
            title="Send official e-receipt directly to member's WhatsApp"
            onClick={handleSendWhatsApp}
          >
            <UiIcon name="chat" /> Send on WhatsApp
          </button>
          <button
            type="button"
            className="receipt-btn receipt-btn--secondary"
            title="Copy receipt text formatted for WhatsApp"
            onClick={handleCopyWhatsAppMessage}
          >
            {copied ? '✓ Copied' : 'Copy Text'}
          </button>
          <button type="button" className="receipt-btn receipt-btn--primary" onClick={handlePrint}>
            <UiIcon name="download" /> Print Receipt
          </button>
          <button type="button" className="receipt-btn receipt-btn--secondary" onClick={handleDownloadText}>
            Download .TXT
          </button>
          <button type="button" className="receipt-btn receipt-btn--ghost" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
