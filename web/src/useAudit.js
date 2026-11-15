import { useEffect, useState } from "react";
import { api } from "./api.js";

export function buildQuery(filters, extra = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...extra })) {
    if (v !== "" && v != null) qs.set(k, v);
  }
  return qs.toString();
}

export function useAudit(path, filters, page, pageSize = 25) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const query = buildQuery(filters, { page, page_size: pageSize });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api(`${path}?${query}`)
      .then((d) => { if (alive) { setData(d); setError(""); } })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [path, query]);

  return { data, error, loading };
}
