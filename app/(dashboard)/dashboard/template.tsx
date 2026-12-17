/**
 * O template remonta a cada troca de página: o conteúdo novo entra com um fade curto
 * (só opacidade, para não mexer em barras fixas). O menu e o cabeçalho ficam parados.
 */
export default function DashboardPageTemplate({ children }: { children: React.ReactNode }) {
  return <div className="dash-page">{children}</div>
}
