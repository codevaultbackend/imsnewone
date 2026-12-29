"use client";
import { useMemo } from "react";
import { Data } from "./Data";
import DashboardPanel, { type DashboardProps } from "./DashboardPanel";
import { stores, storePath, type Store } from "./management";

function CompanyStores({
  all,
  reload,
  ...props
}: DashboardProps & { all: Store[]; reload: () => void }) {
  const companyId = props.company.id;
  const list = useMemo(
    () => all.filter((store) => store.company_id === companyId),
    [all, companyId],
  );
  return <DashboardPanel {...props} list={list} reload={reload} />;
}

export default function Dashboard(props: DashboardProps) {
  return (
    <Data
      key={props.company.id}
      path={storePath(props.company.id)}
      schema={stores}
    >
      {({ stores: all }, reload) => (
        <CompanyStores {...props} all={all} reload={reload} />
      )}
    </Data>
  );
}
