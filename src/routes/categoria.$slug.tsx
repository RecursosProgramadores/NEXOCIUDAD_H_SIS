import { createFileRoute, notFound } from "@tanstack/react-router";
import { AlertsPage } from "@/components/nexociudad/alerts-page";
import { CommercePage } from "@/components/nexociudad/commerce-page";
import { CommunityPage } from "@/components/nexociudad/community-page";
import { CulturePage } from "@/components/nexociudad/culture-page";
import { EducationPage } from "@/components/nexociudad/education-page";
import { HealthPage } from "@/components/nexociudad/health-page";
import { WeatherPage } from "@/components/nexociudad/weather";
import { JobsPage } from "@/components/nexociudad/jobs-page";
import { NewsPage } from "@/components/nexociudad/news-page";
import { CategoryPage } from "@/components/nexociudad/pages";
import { PowerPage } from "@/components/nexociudad/power-page";
import { ProceduresPage } from "@/components/nexociudad/procedures-page";
import { SecurityPage } from "@/components/nexociudad/security-page";
import { TourismPage } from "@/components/nexociudad/tourism-page";
import { TrafficPage } from "@/components/nexociudad/traffic-page";
import { WorksPage } from "@/components/nexociudad/works-page";
import { alertSearchSchema } from "@/lib/alerts";
import { loadCityContent } from "@/lib/city-content";
import { loadCatalogs } from "@/lib/city-catalogs";
import { businessSearchSchema } from "@/lib/commerce";
import { communitySearchSchema } from "@/lib/community";
import { loadCulture } from "@/lib/culture";
import { educationSearchSchema } from "@/lib/education";
import { loadFacilities } from "@/lib/health";
import { jobSearchSchema, loadJobs } from "@/lib/jobs";
import { loadNews } from "@/lib/news";
import { powerSearchSchema } from "@/lib/power";
import { institutionSearchSchema, tourismSearchSchema } from "@/lib/tourism-filters";
import { pageHead } from "@/lib/seo";
import { trafficSearchSchema } from "@/lib/traffic";
import { workSearchSchema } from "@/lib/works";

export const Route = createFileRoute("/categoria/$slug")({
  validateSearch: tourismSearchSchema
    .merge(jobSearchSchema)
    .merge(communitySearchSchema)
    .merge(institutionSearchSchema)
    .merge(businessSearchSchema)
    .merge(trafficSearchSchema)
    .merge(educationSearchSchema)
    .merge(powerSearchSchema)
    .merge(workSearchSchema)
    .merge(alertSearchSchema),
  loader: async ({ context, params }) => {
    const [catalogs, content, jobs, culture, news, facilities] = await Promise.all([
      loadCatalogs(context.queryClient),
      loadCityContent(context.queryClient),
      params.slug === "empleos" ? loadJobs(context.queryClient) : undefined,
      params.slug === "eventos" ? loadCulture(context.queryClient) : undefined,
      params.slug === "noticias" ? loadNews(context.queryClient) : undefined,
      params.slug === "salud" ? loadFacilities(context.queryClient) : undefined,
    ]);
    const category = catalogs.categories.find(({ slug }) => slug === params.slug);
    if (!category) throw notFound();
    return { category, content, jobs, culture, news, facilities };
  },
  head: ({ loaderData }) => {
    const category = loaderData?.category;
    if (!category) return {};
    const names: Record<string, string> = {
      noticias: "Noticias y actualidad",
      tramites: "Trámites e instituciones",
      comercio: "Comercio y servicios",
    };
    return pageHead({
      title: `${names[category.slug] ?? category.title} | NexoCiudad Huánuco`,
      description: category.description,
      path: `/categoria/${category.slug}`,
      crumbs: [{ name: category.shortTitle, path: `/categoria/${category.slug}` }],
    });
  },
  component: CategoryRoute,
});

function CategoryRoute() {
  const { slug } = Route.useParams();
  const { content, jobs, culture, news, facilities } = Route.useLoaderData();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const onChange = (search: typeof filters) =>
    void navigate({ search, replace: true, resetScroll: false });
  return (
    <>
      {slug === "turismo" ? (
        <TourismPage initial={content} filters={filters} onChange={onChange} />
      ) : slug === "empleos" ? (
        <JobsPage
          initial={jobs}
          initialContent={content}
          filters={{
            tipo: filters.tipo,
            distrito: filters.distrito,
            sector: filters.sector,
            modalidad: filters.modalidad,
          }}
          onChange={onChange}
        />
      ) : slug === "clima" ? (
        <WeatherPage initial={content} />
      ) : slug === "eventos" ? (
        <CulturePage initial={content} initialCulture={culture} />
      ) : slug === "noticias" ? (
        <NewsPage initial={news} />
      ) : slug === "comunidad" ? (
        <CommunityPage
          initial={content}
          filters={{
            participacion: filters.participacion,
            estado: filters.estado,
            distrito: filters.distrito,
          }}
          onChange={onChange}
        />
      ) : slug === "seguridad" ? (
        <SecurityPage
          initial={content}
          filters={{ tema: filters.tema, distrito: filters.distrito }}
          onChange={onChange}
        />
      ) : slug === "salud" ? (
        <HealthPage
          initial={content}
          initialFacilities={facilities}
          filters={{ tema: filters.tema, distrito: filters.distrito }}
          onChange={onChange}
        />
      ) : slug === "comercio" ? (
        <CommercePage
          initial={content}
          filters={{ tema: filters.tema, distrito: filters.distrito, negocio: filters.negocio }}
          onChange={onChange}
        />
      ) : slug === "transito" ? (
        <TrafficPage
          initial={content}
          filters={{ tema: filters.tema, distrito: filters.distrito, via: filters.via }}
          onChange={onChange}
        />
      ) : slug === "educacion" ? (
        <EducationPage
          initial={content}
          filters={{
            tema: filters.tema,
            distrito: filters.distrito,
            nivel: filters.nivel,
            formato: filters.formato,
            entidad: filters.entidad,
            vigencia: filters.vigencia,
            cierre: filters.cierre,
          }}
          onChange={onChange}
        />
      ) : slug === "electricidad" ? (
        <PowerPage
          initial={content}
          filters={{
            tema: filters.tema,
            distrito: filters.distrito,
            entidad: filters.entidad,
            situacion: filters.situacion,
            fecha: filters.fecha,
          }}
          onChange={onChange}
        />
      ) : slug === "obras" ? (
        <WorksPage
          initial={content}
          filters={{
            tema: filters.tema,
            distrito: filters.distrito,
            entidad: filters.entidad,
            etapa: filters.etapa,
            anio: filters.anio,
            punto: filters.punto,
          }}
          onChange={onChange}
        />
      ) : slug === "alertas" ? (
        <AlertsPage
          initial={content}
          filters={{
            tema: filters.tema,
            distrito: filters.distrito,
            entidad: filters.entidad,
            gravedad: filters.gravedad,
            aviso: filters.aviso,
            fecha: filters.fecha,
          }}
          onChange={onChange}
        />
      ) : slug === "tramites" ? (
        <ProceduresPage
          initial={content}
          filters={{
            tema: filters.tema,
            distrito: filters.distrito,
            institucion: filters.institucion,
          }}
          onChange={onChange}
        />
      ) : (
        <CategoryPage initial={content} slug={slug} />
      )}
    </>
  );
}
