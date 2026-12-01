import { ChannelChart, FunnelChart, NewReturningChart, PositionDistributionChart, WeeklyLineChart } from "@/components/dashboard/charts";
import { ChangeBadge } from "@/components/change-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DashboardData } from "@/lib/dashboard";
import { formatValue } from "@/lib/format";

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-3 py-2 text-left text-xs font-medium text-muted-foreground ${className}`}>{children}</th>;
}

function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2 tabular-nums ${className}`}>{children}</td>;
}

export function DashboardTabs({ data }: { data: DashboardData }) {
  const { product, acquisition, seo } = data;
  return (
    <Tabs defaultValue="product">
      <TabsList>
        <TabsTrigger value="product">Product</TabsTrigger>
        <TabsTrigger value="acquisition">Acquisition</TabsTrigger>
        <TabsTrigger value="seo">SEO</TabsTrigger>
      </TabsList>

      {/* Product */}
      <TabsContent value="product" className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Funnel</CardTitle>
            <CardDescription>Unique users, last 7 days, with step conversion</CardDescription>
          </CardHeader>
          <CardContent>
            {product.funnel[0].value > 0 ? <FunnelChart steps={product.funnel} /> : <Empty>No funnel data in the last 7 days.</Empty>}
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>New vs. returning users</CardTitle>
            <CardDescription>Daily, last 8 weeks · 📝 marks days with a note</CardDescription>
          </CardHeader>
          <CardContent>
            <NewReturningChart data={product.newReturning} />
          </CardContent>
        </Card>
      </TabsContent>

      {/* Acquisition */}
      <TabsContent value="acquisition" className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>New users by channel</CardTitle>
            <CardDescription>Daily, last 4 weeks (GA4 first user primary channel group) · 📝 marks notes</CardDescription>
          </CardHeader>
          <CardContent>
            <ChannelChart data={acquisition.channelData} channels={acquisition.channels} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Spend & efficiency</CardTitle>
            <CardDescription>
              Weekly entries. Cost per new user = channel spend ÷ new users from that channel in the same 7 days.
              {acquisition.costPerNewUser !== null && (
                <> Latest blended paid cost: <span className="font-medium text-foreground">{formatValue(acquisition.costPerNewUser, "currency")}</span>.</>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {acquisition.hasSpend ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="border-b">
                    <tr>
                      <Th>Week of</Th>
                      <Th className="text-right">Paid search</Th>
                      <Th className="text-right">Cost / user</Th>
                      <Th className="text-right">Paid social</Th>
                      <Th className="text-right">Cost / user</Th>
                      <Th className="text-right">Other</Th>
                      <Th className="text-right">Hours</Th>
                      <Th className="text-right">New users / hour</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {acquisition.spendRows.map((r) => (
                      <tr key={r.week}>
                        <Td>{r.week}</Td>
                        <Td className="text-right">{formatValue(r.paidSearch, "currency")}</Td>
                        <Td className="text-right">{formatValue(r.costSearch, "currency")}</Td>
                        <Td className="text-right">{formatValue(r.paidSocial, "currency")}</Td>
                        <Td className="text-right">{formatValue(r.costSocial, "currency")}</Td>
                        <Td className="text-right">{formatValue(r.other, "currency")}</Td>
                        <Td className="text-right">{formatValue(r.hours, "count")}</Td>
                        <Td className="text-right">{formatValue(r.usersPerHour, "count")}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>Log weekly spend and marketing hours in Data entry → Weekly to see cost per user.</Empty>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* SEO */}
      <TabsContent value="seo" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Search clicks</CardTitle>
            <CardDescription>Weekly, Search Console</CardDescription>
          </CardHeader>
          <CardContent>
            {seo.hasGsc ? <WeeklyLineChart data={seo.gscClicks} label="Clicks" type="count" /> : <Empty>No Search Console data yet.</Empty>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Search impressions</CardTitle>
            <CardDescription>Weekly, Search Console</CardDescription>
          </CardHeader>
          <CardContent>
            {seo.hasGsc ? <WeeklyLineChart data={seo.gscImpressions} label="Impressions" type="count" /> : <Empty>No Search Console data yet.</Empty>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Keyword positions</CardTitle>
            <CardDescription>
              Semrush, monthly.
              {seo.strikingDistanceRatio !== null && (
                <> Striking-distance ratio: <span className="font-medium text-foreground">{formatValue(seo.strikingDistanceRatio, "ratio")}</span></>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {seo.positions.length ? <PositionDistributionChart data={seo.positions} /> : <Empty>Enter Semrush “Keywords by position” monthly to see this.</Empty>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Competitors</CardTitle>
            <CardDescription>Latest month, Semrush estimates</CardDescription>
          </CardHeader>
          <CardContent>
            {seo.hasSemrush ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b">
                    <tr>
                      <Th>Metric</Th>
                      {seo.competitorTable.columns.map((c) => (
                        <Th key={c} className="text-right">
                          {c}
                        </Th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {seo.competitorTable.rows.map((r) => (
                      <tr key={r.label}>
                        <Td className="text-muted-foreground">{r.label}</Td>
                        <Td className="text-right font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            {formatValue(r.own, r.type)}
                            {r.ownChange !== null && <ChangeBadge change={r.ownChange} suffix="" />}
                          </span>
                        </Td>
                        {r.competitors.map((v, i) => (
                          <Td key={i} className="text-right">
                            {formatValue(v, r.type)}
                          </Td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>Turn on Semrush in Settings and log monthly values to compare with competitors.</Empty>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
