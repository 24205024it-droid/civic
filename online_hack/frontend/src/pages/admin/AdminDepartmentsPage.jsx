import React, { useEffect, useState } from 'react';
import { Building2, Mail, Users, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../services/api';
import { LoadingSpinner } from '../../components/UI';

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/departments')
      .then(({ data }) => setDepartments(data.departments || []))
      .catch((error) => toast.error(getErrorMessage(error, 'Failed to load departments.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading departments..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">Municipal Departments</h1>
        <p className="mt-1 text-sm text-slate-500">
          Smart routing rules automatically dispatch incoming civic issues to these departments.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept) => (
          <div key={dept._id} className="card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-light text-brand">
                  <Building2 className="h-5 w-5" />
                </div>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  {dept.code}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-bold text-navy">{dept.name}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{dept.description}</p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {(dept.categories || []).map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    <Tag className="h-3 w-3 text-brand" />
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-extrabold text-navy">{dept.stats?.total ?? 0}</div>
                  <div className="text-[10px] text-slate-500">Total</div>
                </div>
                <div className="rounded-lg bg-amber-50 p-2">
                  <div className="font-extrabold text-amber-700">{dept.stats?.pending ?? 0}</div>
                  <div className="text-[10px] text-amber-600">Pending</div>
                </div>
                <div className="rounded-lg bg-emerald-50 p-2">
                  <div className="font-extrabold text-emerald-700">{dept.stats?.resolved ?? 0}</div>
                  <div className="text-[10px] text-emerald-600">Resolved</div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {dept.stats?.officers ?? 0} officers
                </span>
                {dept.contactEmail && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="h-3.5 w-3.5" /> {dept.contactEmail}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
