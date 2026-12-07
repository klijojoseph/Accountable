import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { z } from "zod";
import { api, ApiError, type Activity, type Contact, type Deal, type Organization } from "./api";
import { STAGES } from "./stages";

export type Payload = Record<string, unknown>;

const toNull = (value: string) => (value.trim() === "" ? null : value.trim());
const toId = (value: string) => (value === "" ? null : Number(value));
const toCents = (value: string) => Math.round(Number(value) * 100);
const isMoney = (value: string) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
const isPercent = (value: string) =>
  value.trim() === "" || (Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 100);

/** A local date-time for a datetime-local input, such as "2026-12-03T14:15". */
export function localDateTimeValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function useErrorReporter<V extends FieldValues>(setError: UseFormSetError<V>) {
  return (error: unknown): string => {
    if (error instanceof ApiError) {
      for (const [field, message] of Object.entries(error.fields)) {
        setError(field as Path<V>, { message });
      }
    }
    return error instanceof Error ? error.message : "Something went wrong.";
  };
}

/** Puts the keyboard focus in a form's first field when the form opens. */
function useFocusOnOpen() {
  const [field, setField] = useState<HTMLInputElement | null>(null);
  useEffect(() => {
    field?.focus();
  }, [field]);
  return setField;
}

function Field({
  label,
  error,
  wide,
  children,
}: {
  label: string;
  error?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`field${wide ? " wide" : ""}`}>
      <span>{label}</span>
      {children}
      {error ? <span className="error">{error}</span> : null}
    </label>
  );
}

function FormFrame({
  onSubmit,
  onCancel,
  formError,
  submitLabel,
  busy,
  children,
}: {
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  formError: string | null;
  submitLabel: string;
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {children}
      {formError ? <p className="field error wide">{formError}</p> : null}
      <div className="form-actions">
        <button type="button" className="button quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

type SaveFn = (payload: Payload) => Promise<unknown>;

// Organizations

const organizationSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type OrganizationValues = z.infer<typeof organizationSchema>;

export function OrganizationForm({
  initial,
  save,
  onCancel,
}: {
  initial?: Organization;
  save: SaveFn;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: initial?.name ?? "",
      website: initial?.website ?? "",
      industry: initial?.industry ?? "",
      notes: initial?.notes ?? "",
    },
  });
  const report = useErrorReporter(setError);
  const { ref: nameRef, ...nameField } = register("name");
  const setNameInput = useFocusOnOpen();
  const submitForm = async (values: OrganizationValues) => {
    try {
      await save({
        name: values.name.trim(),
        website: toNull(values.website),
        industry: toNull(values.industry),
        notes: toNull(values.notes),
      });
    } catch (error) {
      setError("root", { message: report(error) });
    }
  };
  return (
    <FormFrame
      onSubmit={handleSubmit(submitForm)}
      onCancel={onCancel}
      formError={errors.root?.message ?? null}
      submitLabel={initial ? "Save" : "Add organization"}
      busy={isSubmitting}
    >
      <Field label="Name" error={errors.name?.message} wide>
        <input
          {...nameField}
          ref={(el) => {
            nameRef(el);
            setNameInput(el);
          }}
        />
      </Field>
      <Field label="Website">
        <input {...register("website")} />
      </Field>
      <Field label="Industry">
        <input {...register("industry")} />
      </Field>
      <Field label="Notes" wide>
        <textarea rows={3} {...register("notes")} />
      </Field>
    </FormFrame>
  );
}

// Contacts

const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  email: z.string(),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"]),
});
type ContactValues = z.infer<typeof contactSchema>;

function contactDefaults(initial?: Contact): ContactValues {
  return {
    name: initial?.name ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    job_title: initial?.job_title ?? "",
    organization_id: initial?.organization_id?.toString() ?? "",
    status: initial?.status ?? "lead",
  };
}

function contactPayload(values: ContactValues): Payload {
  return {
    name: values.name.trim(),
    email: toNull(values.email),
    phone: toNull(values.phone),
    job_title: toNull(values.job_title),
    organization_id: toId(values.organization_id),
    status: values.status,
  };
}

export function ContactForm({ initial, save, onCancel }: { initial?: Contact; save: SaveFn; onCancel: () => void }) {
  const organizations = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.get<Organization[]>("/api/organizations"),
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(initial),
  });
  const report = useErrorReporter(setError);
  const { ref: nameRef, ...nameField } = register("name");
  const setNameInput = useFocusOnOpen();
  const submitForm = async (values: ContactValues) => {
    try {
      await save(contactPayload(values));
    } catch (error) {
      setError("root", { message: report(error) });
    }
  };
  return (
    <FormFrame
      onSubmit={handleSubmit(submitForm)}
      onCancel={onCancel}
      formError={errors.root?.message ?? null}
      submitLabel={initial ? "Save" : "Add contact"}
      busy={isSubmitting}
    >
      <Field label="Name" error={errors.name?.message} wide>
        <input
          {...nameField}
          ref={(el) => {
            nameRef(el);
            setNameInput(el);
          }}
        />
      </Field>
      <Field label="Email">
        <input type="email" {...register("email")} />
      </Field>
      <Field label="Phone">
        <input {...register("phone")} />
      </Field>
      <Field label="Job title">
        <input {...register("job_title")} />
      </Field>
      <Field label="Organization">
        <select {...register("organization_id")}>
          <option value="">No organization</option>
          {(organizations.data ?? []).map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Status" wide>
        <select {...register("status")}>
          <option value="lead">Lead</option>
          <option value="qualified">Qualified</option>
          <option value="customer">Customer</option>
        </select>
      </Field>
    </FormFrame>
  );
}

// Deals

const stageNames = STAGES.map((s) => s.name) as [string, ...string[]];
const dealSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  organization_id: z.string(),
  main_contact_id: z.string(),
  stage: z.enum(stageNames),
  value: z.string().refine(isMoney, "Enter an amount of zero or more."),
  probability: z.string().refine(isPercent, "Enter a whole percent from 0 to 100, or leave it blank."),
  expected_close_date: z.string(),
});
type DealValues = z.infer<typeof dealSchema>;

function dealDefaults(initial: Deal | undefined, defaultStage: string): DealValues {
  return {
    name: initial?.name ?? "",
    organization_id: initial?.organization?.id.toString() ?? "",
    main_contact_id: initial?.main_contact?.id.toString() ?? "",
    stage: initial?.stage ?? (defaultStage as DealValues["stage"]),
    value: initial ? (initial.value_cents / 100).toString() : "",
    probability: initial ? initial.probability.toString() : "",
    expected_close_date: initial?.expected_close_date ?? "",
  };
}

function dealPayload(values: DealValues, initial: Deal | undefined): Payload {
  const payload: Payload = {
    name: values.name.trim(),
    organization_id: toId(values.organization_id),
    main_contact_id: toId(values.main_contact_id),
    stage: values.stage,
    value_cents: toCents(values.value),
    expected_close_date: toNull(values.expected_close_date),
  };
  // Send the probability only when it was typed in, so a stage change keeps its default.
  const typed = values.probability.trim();
  if (typed !== "" && (!initial || typed !== initial.probability.toString())) {
    payload.probability = Number(typed);
  }
  return payload;
}

export function DealForm({
  initial,
  defaultStage = "New",
  save,
  onCancel,
}: {
  initial?: Deal;
  defaultStage?: string;
  save: SaveFn;
  onCancel: () => void;
}) {
  const organizations = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.get<Organization[]>("/api/organizations"),
  });
  const contacts = useQuery({ queryKey: ["contacts", "all"], queryFn: () => api.get<Contact[]>("/api/contacts") });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: dealDefaults(initial, defaultStage),
  });
  const report = useErrorReporter(setError);
  const { ref: nameRef, ...nameField } = register("name");
  const setNameInput = useFocusOnOpen();
  const submitForm = async (values: DealValues) => {
    try {
      await save(dealPayload(values, initial));
    } catch (error) {
      setError("root", { message: report(error) });
    }
  };
  return (
    <FormFrame
      onSubmit={handleSubmit(submitForm)}
      onCancel={onCancel}
      formError={errors.root?.message ?? null}
      submitLabel={initial ? "Save" : "Add deal"}
      busy={isSubmitting}
    >
      <Field label="Name" error={errors.name?.message} wide>
        <input
          {...nameField}
          ref={(el) => {
            nameRef(el);
            setNameInput(el);
          }}
        />
      </Field>
      <Field label="Organization">
        <select {...register("organization_id")}>
          <option value="">No organization</option>
          {(organizations.data ?? []).map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Main contact">
        <select {...register("main_contact_id")}>
          <option value="">No main contact</option>
          {(contacts.data ?? []).map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Stage">
        <select {...register("stage")}>
          {STAGES.map((stage) => (
            <option key={stage.name} value={stage.name}>
              {stage.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Value (US dollars)" error={errors.value?.message}>
        <input inputMode="decimal" {...register("value")} />
      </Field>
      <Field label="Probability of close (%)" error={errors.probability?.message}>
        <input inputMode="numeric" placeholder="Stage default" {...register("probability")} />
      </Field>
      <Field label="Expected close date">
        <input type="date" {...register("expected_close_date")} />
      </Field>
    </FormFrame>
  );
}

// Activities

const activitySchema = z.object({
  kind: z.enum(["note", "call", "email"]),
  description: z.string(),
  occurred_at: z.string().min(1, "Enter when it happened."),
  follow_up_date: z.string(),
});
type ActivityValues = z.infer<typeof activitySchema>;

export function ActivityForm({ initial, save, onCancel }: { initial?: Activity; save: SaveFn; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      kind: initial && initial.kind !== "stage_change" ? initial.kind : "note",
      description: initial?.description ?? "",
      occurred_at: initial ? initial.occurred_at.slice(0, 16) : localDateTimeValue(),
      follow_up_date: initial?.follow_up_date ?? "",
    },
  });
  const report = useErrorReporter(setError);
  const submitForm = async (values: ActivityValues) => {
    try {
      await save({
        kind: values.kind,
        description: values.description.trim(),
        occurred_at: values.occurred_at.length === 16 ? `${values.occurred_at}:00` : values.occurred_at,
        follow_up_date: toNull(values.follow_up_date),
      });
    } catch (error) {
      setError("root", { message: report(error) });
    }
  };
  return (
    <FormFrame
      onSubmit={handleSubmit(submitForm)}
      onCancel={onCancel}
      formError={errors.root?.message ?? null}
      submitLabel={initial ? "Save" : "Log activity"}
      busy={isSubmitting}
    >
      <Field label="Type">
        <select {...register("kind")}>
          <option value="note">Note</option>
          <option value="call">Call</option>
          <option value="email">Email</option>
        </select>
      </Field>
      <Field label="When" error={errors.occurred_at?.message}>
        <input type="datetime-local" {...register("occurred_at")} />
      </Field>
      <Field label="Description" wide>
        <textarea rows={3} {...register("description")} />
      </Field>
      <Field label="Follow-up date">
        <input type="date" {...register("follow_up_date")} />
      </Field>
    </FormFrame>
  );
}
