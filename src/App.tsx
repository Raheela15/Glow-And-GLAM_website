import { RouterProvider, useRouter } from './context/RouterContext';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { StoreProvider } from './context/StoreContext';
import { FocusedCheckoutHeader, Header } from './components/Header';
import { Footer } from './components/Footer';
import { QuickViewModal } from './components/QuickViewModal';
import { AiShoppingAssistant } from './components/AiShoppingAssistant';
import { Toast } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { ShopAllPage } from './pages/ShopAllPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { CartWishlistPage } from './pages/CartWishlistPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { AccountDashboardPage } from './pages/AccountDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function AppShell() {
  const { location } = useRouter();
  const path = location.pathname;

  const isCheckout = path === '/checkout';
  const isShop = path === '/shop';
  const isProduct = path === '/product';
  const isCart = path === '/cart';
  const isRegister = path === '/register';
  const isLogin = path === '/login';
  const isAccount = path === '/account';
  const isAdminLogin = path === '/admin/login' || path === '/admin';
  const isAdminDashboard = path === '/admin/dashboard';
  const isAdminRoute = isAdminLogin || isAdminDashboard;

  let page = <HomePage />;
  let footerVariant: 'full' | 'compact' = 'full';

  if (isShop) {
    page = <ShopAllPage />;
    footerVariant = 'compact';
  } else if (isProduct) {
    page = <ProductDetailsPage />;
    footerVariant = 'compact';
  } else if (isCart) {
    page = <CartWishlistPage />;
    footerVariant = 'compact';
  } else if (isCheckout) {
    page = <CheckoutPage />;
    footerVariant = 'compact';
  } else if (isRegister) {
    page = <RegisterPage />;
    footerVariant = 'compact';
  } else if (isLogin) {
    page = <LoginPage />;
    footerVariant = 'compact';
  } else if (isAccount) {
    page = <AccountDashboardPage />;
    footerVariant = 'compact';
  } else if (isAdminLogin) {
    page = <AdminLoginPage />;
    footerVariant = 'compact';
  } else if (isAdminDashboard) {
    page = <AdminDashboardPage />;
    footerVariant = 'compact';
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      {isCheckout ? <FocusedCheckoutHeader /> : isAdminRoute ? null : <Header />}
      {page}
      <Footer variant={footerVariant} />
      {!isAdminRoute && <QuickViewModal />}
      {!isAdminRoute && <AiShoppingAssistant />}
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <CatalogProvider>
          <StoreProvider>
            <AppShell />
          </StoreProvider>
        </CatalogProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
