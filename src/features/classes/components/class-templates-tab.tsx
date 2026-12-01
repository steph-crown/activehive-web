import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type ColumnDef } from "@tanstack/react-table";
import * as React from "react";
import { useTemplatesQuery } from "../services";
import type { ClassTemplate } from "../types";
import { UseTemplateModal } from "./use-template-modal";

const createTemplateColumns = (
  onUse: (template: ClassTemplate) => void,
): ColumnDef<ClassTemplate>[] => [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="font-medium">{row.getValue("name")}</div>
    ),
  },
  {
    id: "category",
    header: "Category",
    cell: ({ row }) => (
      <Badge variant="outline">{row.original.metadata?.category || "N/A"}</Badge>
    ),
  },
  {
    id: "difficulty",
    header: "Difficulty",
    cell: ({ row }) => (
      <Badge variant="secondary">
        {row.original.metadata?.difficulty || "N/A"}
      </Badge>
    ),
  },
  {
    accessorKey: "capacity",
    header: "Capacity",
    cell: ({ row }) => (
      <div className="text-sm">{row.getValue("capacity")}</div>
    ),
  },
  {
    id: "duration",
    header: "Duration (min)",
    cell: ({ row }) => (
      <div className="text-sm">{row.original.metadata?.duration ?? "—"}</div>
    ),
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={() => onUse(row.original)}>
        Use template
      </Button>
    ),
  },
];

/** Owners can use the platform's templates; only platform admins create them. */
export function ClassTemplatesTab() {
  const [selectedTemplate, setSelectedTemplate] =
    React.useState<ClassTemplate | null>(null);
  const { data: templates, isLoading, error, refetch } = useTemplatesQuery();
  const columns = React.useMemo(
    () => createTemplateColumns(setSelectedTemplate),
    [],
  );

  if (error) {
    return (
      <QueryError
        title="We couldn't load templates"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <DataTable
        data={templates ?? []}
        columns={columns}
        enableTabs={false}
        getRowId={(row) => row.id}
        emptyMessage="No templates found."
        isLoading={isLoading}
      />

      <UseTemplateModal
        open={selectedTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTemplate(null);
        }}
        selectedTemplate={selectedTemplate}
        onSuccess={() => setSelectedTemplate(null)}
      />
    </div>
  );
}
