/** Made again on every page change, which starts the colour sweep between the pages of the portal. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="portal-sweep" aria-hidden />
      <div className="portal-page-in">{children}</div>
    </>
  );
}
