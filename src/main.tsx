import ReactDOM from "react-dom/client";
import "./styles.css";
import Overlay from "./Overlay";
import SettingsPage from "./Settings";
import Island from "./Island";

function Main() {
  const path = window.location.pathname;
  if (path === "/overlay") return <Overlay />;
  if (path === "/island") return <Island />;
  return <SettingsPage />; // ← padrão: mostra Settings direto
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Main />);

export default Main;