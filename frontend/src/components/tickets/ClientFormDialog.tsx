import { useState, type SubmitEvent } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { useSaveClient, type ClientFormData } from "@/services/clientService"
import type { Client } from "@/types/user"

interface ClientFormDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    client?: Client
    onSaved?: (client: Client) => void
}

const emptyForm: ClientFormData = { name: "", phone: "", email: "", address: "" }

function toForm(client?: Client): ClientFormData {
    if (!client) return emptyForm
    return {
        name: client.name,
        phone: client.phone ?? "",
        email: client.email ?? "",
        address: client.address ?? "",
    }
}

export function ClientFormDialog({ open, onOpenChange, client, onSaved }: ClientFormDialogProps) {
    const [form, setForm] = useState<ClientFormData>(() => toForm(client))
    const [nameError, setNameError] = useState(false)
    const [wasOpen, setWasOpen] = useState(open)
    const saveClient = useSaveClient()
    const isEditing = client !== undefined

    if (open !== wasOpen) {
        setWasOpen(open)
        if (open) {
            setForm(toForm(client))
            setNameError(false)
        }
    }

    function update(field: keyof ClientFormData, value: string) {
        setForm((current) => ({ ...current, [field]: value }))
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        event.stopPropagation()
        if (!form.name.trim()) {
            setNameError(true)
            return
        }

        setNameError(false)
        try {
            const saved = await toast.promise(saveClient.mutateAsync({ ...form, id: client?.id }), {
                loading: { title: isEditing ? "Saving client..." : "Creating client...", type: "loading" },
                success: { title: isEditing ? "Client saved" : "Client created", type: "success" },
                error: (error) => ({
                    title: isEditing ? "Could not save client" : "Could not create client",
                    description: error instanceof Error ? error.message : "The client could not be saved.",
                    type: "error",
                }),
            })
            onSaved?.(saved)
            onOpenChange(false)
        } catch {
            // The toast reports request errors.
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <form className="space-y-5" onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>{isEditing ? "Edit client" : "New client"}</DialogTitle>
                        <DialogDescription>
                            Client contact details. Clients cannot log in to Ticketer.
                        </DialogDescription>
                    </DialogHeader>
                    <FieldGroup>
                        <Field>
                            <FieldLabel htmlFor="client-name">Name</FieldLabel>
                            <Input id="client-name" autoFocus maxLength={200} value={form.name} aria-invalid={nameError} onChange={(event) => update("name", event.target.value)} />
                            {nameError && <p className="text-sm text-destructive">Enter the client's name.</p>}
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="client-phone">Phone</FieldLabel>
                            <Input id="client-phone" type="tel" maxLength={50} value={form.phone} onChange={(event) => update("phone", event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="client-email">Email</FieldLabel>
                            <Input id="client-email" type="email" maxLength={254} value={form.email} onChange={(event) => update("email", event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="client-address">Contact address</FieldLabel>
                            <Input id="client-address" maxLength={500} value={form.address} onChange={(event) => update("address", event.target.value)} />
                        </Field>
                    </FieldGroup>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={saveClient.isPending} onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={saveClient.isPending}>
                            {saveClient.isPending ? "Saving..." : isEditing ? "Save client" : "Create client"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
