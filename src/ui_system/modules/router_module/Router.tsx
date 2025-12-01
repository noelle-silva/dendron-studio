import { useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
  useParams,
} from 'react-router-dom';
import { getRoutes } from './routes';
import { setNavigateFunction, setLocationGetter } from './navigation';
import type { RouteConfig } from './types';

function RouterSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  useEffect(() => {
    setNavigateFunction(navigate);
    setLocationGetter(() => ({
      path: location.pathname,
      params: params as Record<string, string>,
      search: location.search,
      hash: location.hash,
    }));
  }, [navigate, location, params]);

  return null;
}

function renderRoutes(routes: RouteConfig[]) {
  return routes.map((route) => (
    <Route key={route.path} path={route.path} element={<route.component />}>
      {route.children && renderRoutes(route.children)}
    </Route>
  ));
}

export function Router() {
  const routes = getRoutes();

  return (
    <BrowserRouter>
      <RouterSetup />
      <Routes>{renderRoutes(routes)}</Routes>
    </BrowserRouter>
  );
}
