import { useEffect, useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import Invoices from './pages/Invoices';
import Settings from './pages/Settings';
import Menu from './pages/Menu';
import TablesConfig from './pages/TablesConfig';
import Imports from './pages/Imports';
import Inventory from './pages/Inventory';
import Stats from './pages/Stats';
import { DialogProvider } from './components/Dialog';

export default function App() {
   const [refreshKey, setRefreshKey] = useState(0);

   useEffect(() => {
      (async () => {
         try {
            const s = await window.api?.readSettings();
            if (s?.theme === 'dark') document.documentElement.classList.add('dark');
         } catch (err) {
            console.warn('[App] readSettings failed:', err);
         }
      })();
   }, []);

   return (
      <Router>
         <Layout onRefresh={() => setRefreshKey((k) => k + 1)}>
            <Routes>
               <Route path="/" element={<Overview key={refreshKey} />} />
               <Route path="/menu" element={<Menu key={refreshKey} />} />
               <Route path="/tables-config" element={<TablesConfig key={refreshKey} />} />
               <Route path="/imports" element={<Imports key={refreshKey} />} />
               <Route path="/inventory" element={<Inventory key={refreshKey} />} />
               <Route path="/invoices" element={<Invoices key={refreshKey} />} />
               <Route path="/stats" element={<Stats key={refreshKey} />} />
               <Route path="/settings" element={<Settings />} />
               <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
         </Layout>
         <DialogProvider />
      </Router>
   );
}
