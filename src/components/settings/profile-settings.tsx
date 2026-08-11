"use client";

import { Camera, LoaderCircle, Save, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { saveProfileAction } from "@/app/(dashboard)/configuracoes/actions";
import { IconBox, AppSurface } from "@/components/shared/product-ui";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CurrentUserProfile } from "@/types/user-profile";

const ACCEPTED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

export function ProfileSettings({ profile }: { profile: CurrentUserProfile }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [jobTitle, setJobTitle] = useState(profile.jobTitle ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(profile.avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  function markDirty() {
    setDirty(true);
    setMessage(null);
  }

  function handleAvatarChange(file: File | null) {
    if (!file) return;
    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      setMessage("Use uma imagem PNG, JPG ou WEBP.");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setMessage("A foto deve ter no máximo 2 MB.");
      return;
    }

    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    setAvatarFile(file);
    setPreviewUrl(objectUrl);
    setRemoveAvatar(false);
    markDirty();
  }

  function handleRemoveAvatar() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setAvatarFile(null);
    setPreviewUrl(null);
    setRemoveAvatar(true);
    if (inputRef.current) inputRef.current.value = "";
    markDirty();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const formData = new FormData();
    formData.set("displayName", displayName);
    formData.set("jobTitle", jobTitle);
    formData.set("removeAvatar", String(removeAvatar));
    if (avatarFile) formData.set("avatar", avatarFile);

    startTransition(async () => {
      const result = await saveProfileAction(formData);
      setMessage(result.message ?? null);
      if (!result.success) return;

      setDirty(false);
      setAvatarFile(null);
      setRemoveAvatar(false);
      router.refresh();
    });
  }

  return (
    <AppSurface className="p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <IconBox icon={UserRound} />
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-[-0.025em]">Meu perfil</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Atualize as informações exibidas no seu espaço de trabalho.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-7 space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl bg-surface-soft p-4 sm:flex-row sm:items-center">
          <Avatar className="size-20 bg-card shadow-surface">
            {previewUrl ? <AvatarImage src={previewUrl} alt="Foto de perfil" /> : null}
            <AvatarFallback className="bg-primary-fixed text-lg font-semibold text-primary dark:text-white">
              {getInitials(displayName || profile.email)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-medium">Foto de perfil</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              PNG, JPG ou WEBP com até 2 MB.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => handleAvatarChange(event.target.files?.[0] ?? null)}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                <Camera aria-hidden="true" />
                {previewUrl ? "Trocar foto" : "Adicionar foto"}
              </Button>
              {previewUrl ? (
                <Button type="button" variant="ghost" size="sm" onClick={handleRemoveAvatar}>
                  <Trash2 aria-hidden="true" />
                  Remover
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="display-name">Nome</Label>
            <Input
              id="display-name"
              value={displayName}
              maxLength={120}
              onChange={(event) => {
                setDisplayName(event.target.value);
                markDirty();
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-title">Cargo / função</Label>
            <Input
              id="job-title"
              value={jobTitle}
              maxLength={100}
              placeholder="Ex.: Social Media"
              onChange={(event) => {
                setJobTitle(event.target.value);
                markDirty();
              }}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="account-email">E-mail</Label>
            <Input id="account-email" value={profile.email} readOnly aria-readonly="true" />
            <p className="text-xs text-muted-foreground">Gerenciado pela sua conta de acesso.</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className={`text-sm ${message && !dirty ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`} role="status">
            {isPending ? "Salvando..." : message ?? (dirty ? "Alterações não salvas" : "Dados sincronizados")}
          </p>
          <Button type="submit" disabled={isPending || !dirty}>
            {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            Salvar alterações
          </Button>
        </div>
      </form>
    </AppSurface>
  );
}
