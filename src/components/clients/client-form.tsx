"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, LoaderCircle, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  createClientAction,
  updateClientAction,
} from "@/app/(dashboard)/clientes/actions";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  clientFormSchema,
  type ClientFormInput,
  type ClientFormValues,
} from "@/lib/validations/client";
import type { Client, Platform } from "@/types/client";

const categoryLabels: Record<string, string> = {
  social: "Redes sociais",
  paid_media: "Mídia paga",
  analytics: "Analytics",
  local_business: "Negócio local",
};

// The server and the hydration render must agree that the form is not ready.
const subscribeToHydration = () => () => {};
const getHydratedSnapshot = () => true;
const getServerSnapshot = () => false;

type ClientFormProps = {
  client?: Client;
  platforms: Platform[];
  selectedPlatformIds?: string[];
  initialLogoUrl?: string | null;
};

export function ClientForm({
  client,
  platforms,
  selectedPlatformIds = [],
  initialLogoUrl = null,
}: ClientFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(initialLogoUrl);
  const [removeLogo, setRemoveLogo] = useState(false);
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerSnapshot,
  );
  const isEditing = Boolean(client);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormInput, unknown, ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      name: client?.name ?? "",
      website: client?.website ?? "",
      primaryColor: client?.primary_color ?? "#483EA2",
      isActive: client?.is_active ?? true,
      platformIds: selectedPlatformIds,
    },
  });

  const primaryColor =
    useWatch({ control, name: "primaryColor" }) || "#483EA2";
  const groupedPlatforms = useMemo(() => {
    return platforms.reduce<Record<string, Platform[]>>((groups, platform) => {
      groups[platform.category] ??= [];
      groups[platform.category].push(platform);
      return groups;
    }, {});
  }, [platforms]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function updateLogoPreview(file: File | null) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    setLogoFile(file);
    setRemoveLogo(false);
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      objectUrlRef.current = objectUrl;
      setPreviewUrl(objectUrl);
    }
  }

  function clearLogo() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
    setLogoFile(null);
    setPreviewUrl(null);
    setRemoveLogo(Boolean(initialLogoUrl));
  }

  async function onSubmit(values: ClientFormValues) {
    const formData = new FormData();
    formData.set("name", values.name);
    formData.set("website", values.website ?? "");
    formData.set("primaryColor", values.primaryColor ?? "");
    formData.set("isActive", String(values.isActive));
    values.platformIds.forEach((platformId) =>
      formData.append("platformIds", platformId),
    );
    if (logoFile) formData.set("logo", logoFile);
    formData.set("removeLogo", String(removeLogo));

    const result = client
      ? await updateClientAction(client.id, formData)
      : await createClientAction(formData);

    if (!result.success) {
      setError("root", { message: result.message });
      return;
    }

    router.push(`/clientes/${result.data?.id}?status=${isEditing ? "updated" : "created"}`);
    router.refresh();
  }

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {!isHydrated && (
        <p role="status" className="text-sm text-muted-foreground">
          Preparando formulário do cliente...
        </p>
      )}
      <fieldset disabled={!isHydrated} aria-busy={!isHydrated} className="space-y-6">
      {errors.root?.message && (
        <Alert variant="destructive">
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}

      <Card className="border-0 bg-card shadow-surface">
        <CardHeader className="border-b border-border/70 bg-card px-6 py-5 sm:px-7">
          <CardTitle className="text-xl">Dados do cliente</CardTitle>
          <p className="text-sm text-muted-foreground">
            Informações usadas para identificar a conta e personalizar os relatórios.
          </p>
        </CardHeader>
        <CardContent className="grid gap-6 p-6 sm:p-7 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="name">Nome *</Label>
            <Input
              id="name"
              autoComplete="organization"
              placeholder="Nome do cliente"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
            {errors.name && (
              <p id="name-error" className="text-sm text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="website">Site</Label>
            <Input
              id="website"
              type="url"
              inputMode="url"
              placeholder="https://cliente.com.br"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.website)}
              aria-describedby={errors.website ? "website-error" : undefined}
              {...register("website")}
            />
            {errors.website && (
              <p id="website-error" className="text-sm text-destructive">
                {errors.website.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="primaryColor">Cor principal</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                aria-label="Selecionar cor principal"
                className="w-12 shrink-0 cursor-pointer p-1"
                value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : "#483EA2"}
                disabled={isSubmitting}
                onChange={(event) =>
                  setValue("primaryColor", event.target.value.toUpperCase(), {
                    shouldValidate: true,
                  })
                }
              />
              <Input
                id="primaryColor"
                placeholder="#483EA2"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.primaryColor)}
                aria-describedby={
                  errors.primaryColor ? "primary-color-error" : undefined
                }
                {...register("primaryColor")}
              />
            </div>
            {errors.primaryColor && (
              <p id="primary-color-error" className="text-sm text-destructive">
                {errors.primaryColor.message}
              </p>
            )}
          </div>

          <div className="space-y-3 md:col-span-2">
            <Label htmlFor="logo">Logo</Label>
            <div className="flex flex-col gap-5 rounded-2xl bg-surface-soft p-5 sm:flex-row sm:items-center sm:p-6">
              <Avatar className="size-20 rounded-full bg-card">
                {previewUrl ? (
                  <AvatarImage
                    src={previewUrl}
                    alt="Pré-visualização da logo"
                    className="rounded-full object-contain p-1"
                  />
                ) : (
                  <AvatarFallback className="rounded-full bg-accent text-accent-foreground">
                    <ImagePlus aria-hidden="true" />
                  </AvatarFallback>
                )}
              </Avatar>
              <div className="flex-1 space-y-2">
                <Input
                  ref={fileInputRef}
                  id="logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={isSubmitting}
                  onChange={(event) =>
                    updateLogoPreview(event.target.files?.[0] ?? null)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  PNG, JPG ou WEBP. Tamanho máximo de 5 MB.
                </p>
              </div>
              {previewUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={isSubmitting}
                  onClick={clearLogo}
                >
                  <Trash2 aria-hidden="true" />
                  Remover
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl bg-secondary/65 p-5 md:col-span-2">
            <div>
              <Label htmlFor="isActive">Cliente ativo</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Clientes inativos continuam cadastrados, mas ficam identificados.
              </p>
            </div>
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="isActive"
                  checked={field.value}
                  disabled={isSubmitting}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 bg-card shadow-surface">
        <CardHeader className="px-6 pt-6 sm:px-7 sm:pt-7">
          <CardTitle className="text-xl">Plataformas utilizadas</CardTitle>
          <p className="text-sm text-muted-foreground">
            Selecione as plataformas que farão parte dos relatórios deste cliente.
          </p>
        </CardHeader>
        <CardContent className="p-6 pt-2 sm:p-7 sm:pt-2">
          {platforms.length ? (
            <Controller
              control={control}
              name="platformIds"
              render={({ field }) => (
                <div className="grid gap-7 md:grid-cols-2">
                  {Object.entries(groupedPlatforms).map(([category, items]) => (
                    <fieldset key={category} className="space-y-3">
                      <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        {categoryLabels[category] ?? category}
                      </legend>
                      <div className="grid gap-2.5">
                        {items.map((platform) => {
                          const checked = field.value.includes(platform.id);
                          return (
                            <label
                              key={platform.id}
                              className={`group relative flex min-h-20 cursor-pointer items-center gap-4 rounded-xl p-4 ring-1 transition-all duration-200 ${
                                checked
                                  ? "bg-secondary text-secondary-foreground ring-primary/25 shadow-surface"
                                  : "bg-surface-soft ring-transparent hover:-translate-y-0.5 hover:bg-accent/40 dark:hover:bg-accent/70"
                              }`}
                            >
                              <span className="grid size-10 place-items-center rounded-lg bg-card shadow-surface">
                                <PlatformIcon platform={platform.slug} size={24} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold">{platform.name}</span>
                                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                  {checked ? "Incluída nos relatórios" : "Clique para incluir"}
                                </span>
                              </span>
                              <Checkbox
                                className="absolute right-4 top-4"
                                checked={checked}
                                disabled={isSubmitting}
                                onCheckedChange={(nextChecked) => {
                                  field.onChange(
                                    nextChecked
                                      ? [...field.value, platform.id]
                                      : field.value.filter(
                                          (id) => id !== platform.id,
                                        ),
                                  );
                                }}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}
            />
          ) : (
            <Alert>
              <AlertDescription>
                Nenhuma plataforma ativa está disponível. Aplique a migration do
                Supabase antes de cadastrar clientes.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 rounded-xl bg-surface-soft p-4 sm:flex-row sm:justify-end">
        <Button variant="outline" asChild>
          <Link href={client ? `/clientes/${client.id}` : "/clientes"}>
            Cancelar
          </Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {isSubmitting
            ? "Salvando..."
            : client
              ? "Salvar alterações"
              : "Criar cliente"}
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
