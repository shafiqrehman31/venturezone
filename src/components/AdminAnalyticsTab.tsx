import { ORDER_STEPS } from '../data/defaults';
import type {
  ContactInquiry,
  FormationOrder,
  InventoryItem,
  LeadKeyEvent,
} from '../types/domain';

interface AdminAnalyticsTabProps {
  orders: FormationOrder[];
  inventory: InventoryItem[];
  leadEvents: LeadKeyEvent[];
  inquiries: ContactInquiry[];
}

const FORM_LABELS: Record<LeadKeyEvent['formName'], string> = {
  cost_calculator: 'Cost Calculator',
  contact_proposal: 'Contact Proposal Form',
  consultation_desk: 'Consultation Desk',
  zoya_callback: 'Zoya AI Callback',
};

export function AdminAnalyticsTab({
  orders,
  inventory,
  leadEvents,
  inquiries,
}: AdminAnalyticsTabProps) {
  const totalOrders = orders.length;
  const totalPipelineAed = orders.reduce((acc, o) => acc + (o.estimatedTotalAed || 0), 0);
  const avgTicketAed = totalOrders > 0 ? Math.round(totalPipelineAed / totalOrders) : 0;
  const syncedCount = orders.filter((o) => o.pipedriveSyncStatus === 'synced').length;
  const syncRate = totalOrders > 0 ? Math.round((syncedCount / totalOrders) * 100) : 0;
  const completedCount = orders.filter((o) => o.status === 'Completed' || o.currentStep >= 4).length;

  const googleAdsOrders = orders.filter(
    (o) => o.isGoogleAds || o.leadChannel === 'Google Ads' || Boolean(o.gclid)
  ).length;
  const googleAdsInquiries = inquiries.filter(
    (i) => i.isGoogleAds || i.leadChannel === 'Google Ads' || Boolean(i.gclid)
  ).length;
  const googleAdsKeyEvents = leadEvents.filter(
    (e) => e.isGoogleAds || e.leadChannel === 'Google Ads' || Boolean(e.gclid)
  ).length;
  const totalCombinedLeads = totalOrders + inquiries.length;
  const totalGoogleAdsLeads = googleAdsOrders + googleAdsInquiries;
  const googleAdsShare =
    totalCombinedLeads > 0 ? Math.round((totalGoogleAdsLeads / totalCombinedLeads) * 100) : 0;

  const freeZoneOrders = orders.filter((o) => o.jurisdiction === 'Free Zone');
  const mainlandOrders = orders.filter((o) => o.jurisdiction === 'Mainland');
  const freeZoneRev = freeZoneOrders.reduce((sum, o) => sum + (o.estimatedTotalAed || 0), 0);
  const mainlandRev = mainlandOrders.reduce((sum, o) => sum + (o.estimatedTotalAed || 0), 0);
  const maxRev = Math.max(freeZoneRev, mainlandRev, 1);

  // Country code breakdown
  const countryMap = new Map<string, { count: number; valueAed: number }>();
  for (const ord of orders) {
    const code = ord.countryCode || '+971';
    const existing = countryMap.get(code) || { count: 0, valueAed: 0 };
    countryMap.set(code, {
      count: existing.count + 1,
      valueAed: existing.valueAed + (ord.estimatedTotalAed || 0),
    });
  }
  const countryRows = Array.from(countryMap.entries()).sort((a, b) => b[1].count - a[1].count);

  const lowStockCount = inventory.filter(
    (item) => item.alertEnabled && item.stockLevel <= item.lowThreshold
  ).length;

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Pipeline Value</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#111827]">
            AED {totalPipelineAed.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Avg. AED {avgTicketAed.toLocaleString()} per quote
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Customer Orders &amp; Leads</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#111827]">
            {totalOrders}
          </div>
          <div className="mt-1 text-xs font-medium text-[#008A72] tabular-nums">
            {completedCount} license-stage or completed
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Google Ads Leads</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#ff0031]">
            {totalGoogleAdsLeads}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {googleAdsShare}% of {totalCombinedLeads} leads · {googleAdsKeyEvents} key events
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pipedrive CRM Sync</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#111827]">
            {syncRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {syncedCount} of {totalOrders} leads synced to CRM
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Low Inventory Alerts</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              lowStockCount > 0 ? 'text-[#ff0031]' : 'text-[#008A72]'
            }`}
          >
            {lowStockCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {inventory.length} active quota pools
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Jurisdiction Revenue Split */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-[#111827]">
            Revenue by Jurisdiction
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Real-time AED comparison between Free Zone and Dubai Mainland formations.
          </p>

          <div className="mt-6 space-y-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111827]">
                  Dubai Free Zone ({freeZoneOrders.length})
                </span>
                <span className="font-mono font-bold tabular-nums text-[#ff0031]">
                  AED {freeZoneRev.toLocaleString()}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#ff0031] transition-all"
                  style={{ width: `${Math.round((freeZoneRev / maxRev) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111827]">
                  Dubai Mainland LLC ({mainlandOrders.length})
                </span>
                <span className="font-mono font-bold tabular-nums text-[#111827]">
                  AED {mainlandRev.toLocaleString()}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#111827] transition-all"
                  style={{ width: `${Math.round((mainlandRev / maxRev) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h4 className="text-xs font-semibold text-slate-600">
              Founder Traffic by Country Code
            </h4>
            {countryRows.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Country breakdown populates automatically as quotes arrive.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {countryRows.slice(0, 5).map(([code, stat]) => (
                  <div
                    key={code}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-mono font-semibold text-[#111827]">{code}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {stat.count} leads · AED {stat.valueAed.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 6-Stage Formation Pipeline Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-bold text-[#111827]">
            Formation Pipeline Funnel
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Live order distribution across registration milestones.
          </p>

          <div className="mt-5 space-y-3.5">
            {ORDER_STEPS.map((st) => {
              const count = orders.filter((o) => o.status === st.status).length;
              const pct = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;
              return (
                <div key={st.step} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#111827]">
                      0{st.step}. {st.status}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-600">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#00b294] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Backend Key Events & Google Ads Attribution Log */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-base font-bold text-[#111827]">
              Backend Key Events &amp; Google Ads Attribution ({leadEvents.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Every form submission pushes <span className="font-mono font-semibold">lead_form_submitted</span> &amp;{' '}
              <span className="font-mono font-semibold">generate_lead</span> to GTM dataLayer and logs GCLID/UTM attribution here.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#008A72]">
            {googleAdsKeyEvents} Google Ads · {leadEvents.length - googleAdsKeyEvents} Organic/Other
          </span>
        </div>

        {leadEvents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No form submission key events logged yet. When a visitor submits the calculator, contact form, or consultation form, the attribution event appears here in real time.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#FAFAFB] text-slate-500">
                  <th className="px-4 py-3 font-semibold">Key Event</th>
                  <th className="px-4 py-3 font-semibold">Form</th>
                  <th className="px-4 py-3 font-semibold">Lead Ref</th>
                  <th className="px-4 py-3 font-semibold">Channel</th>
                  <th className="px-4 py-3 font-semibold">Google Ads / UTM Details</th>
                  <th className="px-4 py-3 text-right font-semibold">Value (AED)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leadEvents.slice(0, 25).map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#111827]">
                      {evt.eventName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {FORM_LABELS[evt.formName] || evt.formName}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#111827]">
                      {evt.leadRef}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {evt.isGoogleAds ? (
                        <span className="rounded bg-[#ff0031]/10 px-2 py-0.5 text-[11px] font-bold text-[#ff0031]">
                          Google Ads
                        </span>
                      ) : (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {evt.leadChannel}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {[
                        evt.utmCampaign ? `campaign=${evt.utmCampaign}` : '',
                        evt.gclid ? `gclid=${evt.gclid.slice(0, 22)}${evt.gclid.length > 22 ? '…' : ''}` : '',
                        evt.utmTerm ? `kw=${evt.utmTerm}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Direct / No UTM params'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#111827]">
                      {Number(evt.estimatedValueAed || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
