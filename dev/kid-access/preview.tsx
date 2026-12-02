import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route} from 'react-router-dom';
import {AccountAccessGate} from '@/components/AccountAccessGate';
import KidsArcade from '@/pages/KidsArcade';
import '@/index.css';
createRoot(document.getElementById('root')!).render(<BrowserRouter><AccountAccessGate><Routes><Route path="/kids/*" element={<KidsArcade/>}/><Route path="*" element={<div>Regular account navigation</div>}/></Routes></AccountAccessGate></BrowserRouter>);
