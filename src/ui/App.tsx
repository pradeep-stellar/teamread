import { Route, Routes } from "react-router-dom";
import { ArchivesPage, FavoritesPage } from "./FavoritesPage";
import { ArticlePage } from "./ArticlePage";
import { HomePage } from "./HomePage";
import { SetupPage } from "./SetupPage";
import { SubscriptionDetailPage } from "./SubscriptionDetailPage";
import { SubscriptionsPage } from "./SubscriptionsPage";
import { SettingsPage } from "./SettingsPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/setup" element={<SetupPage />} />
      <Route path="/a/:shareId" element={<ArticlePage />} />
      <Route path="/subscriptions" element={<SubscriptionsPage />} />
      <Route path="/subscriptions/:id" element={<SubscriptionDetailPage />} />
      <Route path="/favorites" element={<FavoritesPage />} />
      <Route path="/archives" element={<ArchivesPage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Routes>
  );
}
