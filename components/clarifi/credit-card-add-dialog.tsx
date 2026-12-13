'use client'

import { useState, type FormEvent } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFinanceStore } from '@/lib/store/finance-store'
import type { CreditCardAccount } from '@/types'
import { CreditCard } from 'lucide-react'
import { toast } from 'sonner'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingCard?: CreditCardAccount | null
}

const emptyForm = {
  name: '',
  lastFourDigits: '',
  expiry: '',
}

function formatExpiryInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

function isValidExpiry(expiry: string) {
  if (!/^\d{2}\/\d{2}$/.test(expiry)) return false
  const [mm] = expiry.split('/').map(Number)
  return mm >= 1 && mm <= 12
}

export function maskCardNumber(lastFourDigits: string) {
  const last4 = lastFourDigits.replace(/\D/g, '').slice(-4).padStart(4, '•')
  return `•••• •••• •••• ${last4}`
}

export function CreditCardAddDialog({ open, onOpenChange, editingCard }: Props) {
  const addCreditCard = useFinanceStore((s) => s.addCreditCard)
  const updateCreditCard = useFinanceStore((s) => s.updateCreditCard)

  const [form, setForm] = useState(emptyForm)

  // Preenche o formulário ao abrir o diálogo ou trocar o cartão em edição (ajuste durante o render).
  const [syncedFor, setSyncedFor] = useState({ open: false, card: undefined as typeof editingCard })
  if (open !== syncedFor.open || editingCard !== syncedFor.card) {
    setSyncedFor({ open, card: editingCard })
    if (open) {
      setForm(
        editingCard
          ? {
              name: editingCard.name,
              lastFourDigits: editingCard.lastFourDigits,
              expiry: editingCard.expiry,
            }
          : emptyForm,
      )
    }
  }

  const reset = () => setForm(emptyForm)

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!form.name.trim()) {
      toast.error('Informe o nome do cartão.')
      return
    }
    const last4 = form.lastFourDigits.replace(/\D/g, '')
    if (last4.length !== 4) {
      toast.error('Informe os 4 últimos dígitos do cartão.')
      return
    }
    if (!isValidExpiry(form.expiry)) {
      toast.error('Informe a validade no formato MM/AA.')
      return
    }

    const payload = {
      name: form.name.trim(),
      lastFourDigits: last4,
      expiry: form.expiry,
    }

    if (editingCard) {
      updateCreditCard(editingCard.id, payload)
      toast.success('Cartão atualizado.')
    } else {
      addCreditCard(payload)
      toast.success('Cartão adicionado.')
    }

    reset()
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset()
        onOpenChange(v)
      }}
    >
      <DialogContent className="z-[100] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {editingCard ? 'Editar cartão' : 'Adicionar cartão de crédito'}
          </DialogTitle>
          <DialogDescription>
            Informe um apelido, os 4 últimos dígitos e a validade. Por segurança, o ClariFI nunca pede o
            número completo nem o CVC.
          </DialogDescription>
        </DialogHeader>

        <form className="grid gap-4 py-2" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="cc-name">Nome</Label>
            <Input
              id="cc-name"
              autoFocus
              placeholder="Como está no cartão"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cc-last4">4 últimos dígitos</Label>
              <Input
                id="cc-last4"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="1234"
                value={form.lastFourDigits}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    lastFourDigits: e.target.value.replace(/\D/g, '').slice(0, 4),
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cc-expiry">Validade</Label>
              <Input
                id="cc-expiry"
                inputMode="numeric"
                autoComplete="off"
                placeholder="MM/AA"
                maxLength={5}
                value={form.expiry}
                onChange={(e) =>
                  setForm((f) => ({ ...f, expiry: formatExpiryInput(e.target.value) }))
                }
              />
            </div>
          </div>

          <DialogFooter className="pt-2 sm:pt-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{editingCard ? 'Salvar' : 'Adicionar cartão'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
