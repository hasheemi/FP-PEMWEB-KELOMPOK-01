import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { useAuth } from './hooks/useAuth'
import { PembinaLayout } from './layouts/PembinaLayout'
import { WargaLayout } from './layouts/WargaLayout'
import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AnggotaPage } from './pages/pembina/Anggota'
import { PembinaDashboardPage } from './pages/pembina/Dashboard'
import { GrupPage } from './pages/pembina/Grup'
import { KategoriPage } from './pages/pembina/Kategori'
import { MerchandisePage } from './pages/pembina/Merchandise'
import { PembinaSetoranDetailPage } from './pages/pembina/SetoranDetail'
import { VerifikasiSetoranPage } from './pages/pembina/Verifikasi'
import { WargaDashboardPage } from './pages/warga/Dashboard'
import { BarangSayaPage } from './pages/warga/BarangSaya'
import { HistoriSetoranPage } from './pages/warga/Histori'
import { SetoranDetailPage } from './pages/warga/SetoranDetail'
import { SetorSampahPage } from './pages/warga/SetorSampah'
import { TukarPoinPage } from './pages/warga/TukarPoin'
import { getDashboardPathByRole } from './types/auth'

function RootRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
          <p className="text-sm font-medium text-slate-500">Memuat aplikasi...</p>
        </div>
      </div>
    )
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPathByRole(user.role)} replace />
  }

  return <Navigate to="/login" replace />
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Halaman Auth Warga & Pembina */}
        <Route path="/login" element={<LoginPage initialRole="WARGA" />} />
        <Route path="/login/warga" element={<LoginPage initialRole="WARGA" />} />
        <Route
          path="/login/pembina"
          element={<LoginPage initialRole="PEMBINA" />}
        />

        <Route path="/register" element={<RegisterPage initialRole="WARGA" />} />
        <Route
          path="/register/warga"
          element={<RegisterPage initialRole="WARGA" />}
        />
        <Route
          path="/register/pembina"
          element={<RegisterPage initialRole="PEMBINA" />}
        />

        {/* Area Warga (Peran B — Auth & Warga) */}
        <Route
          path="/warga"
          element={
            <ProtectedRoute allowedRoles={['WARGA']}>
              <WargaLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<WargaDashboardPage />} />
          <Route path="setor" element={<SetorSampahPage />} />
          <Route path="histori" element={<HistoriSetoranPage />} />
          <Route path="setoran/:id" element={<SetoranDetailPage />} />
          <Route path="tukar" element={<TukarPoinPage />} />
          <Route path="penukaran" element={<BarangSayaPage />} />
        </Route>

        {/* Area Pembina (Dashboard, Verifikasi, Detail Setoran, Kategori, Grup, Anggota, Merchandise) */}
        <Route
          path="/pembina"
          element={
            <ProtectedRoute allowedRoles={['PEMBINA']}>
              <PembinaLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<PembinaDashboardPage />} />
          <Route path="verifikasi" element={<VerifikasiSetoranPage />} />
          <Route path="setoran/:id" element={<PembinaSetoranDetailPage />} />
          <Route path="kategori" element={<KategoriPage />} />
          <Route path="grup" element={<GrupPage />} />
          <Route path="anggota" element={<AnggotaPage />} />
          <Route path="merchandise" element={<MerchandisePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
