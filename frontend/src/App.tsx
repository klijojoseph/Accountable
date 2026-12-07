import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { PipelineBoard } from "./pages/Pipeline";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="pipeline" element={<PipelineBoard />} />
      </Route>
    </Routes>
  );
}
