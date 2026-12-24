import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment } from "@/lib/calendar";
import { sourceLabel, type CityItem } from "@/lib/city-content";
import { educationLevels, educationModalities, schoolOf, type Opportunity } from "@/lib/education";
import { EducationNotice, EducationStatusTag, OfficialButton, SchoolLinks } from "./education-page";
import { SchoolMark } from "./map-kind";
import { MapView } from "./map-view";
import { ItemLink } from "./shared";

const NOT_STATED = "La fuente no lo indica";

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="nc-tour-practical">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || NOT_STATED}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OpportunityDetails({ item }: { item: Opportunity }) {
  const now = useNow();
  const { education } = item;
  return (
    <>
      <p className="nc-edu-detail-status">
        <EducationStatusTag education={education} now={now} />
      </p>
      <Rows
        rows={[
          ["Institución responsable", education.institution],
          ["Dirigida a", education.audience],
          ["Nivel", educationLevels[education.level]],
          ["Modalidad", education.modality && educationModalities[education.modality]],
          ["Lugar", education.venue ?? education.place?.address],
          ["Costo", education.cost],
        ]}
      />
      <h2>Fechas importantes</h2>
      <Rows
        rows={[
          ["Inicio", education.opensAt ? formatMoment(education.opensAt) : "Por confirmar"],
          ["Cierre", education.closesAt ? formatMoment(education.closesAt) : "Por confirmar"],
          ...(education.dates
            ? [["Otras fechas", education.dates] as [string, React.ReactNode]]
            : []),
        ]}
      />
      <h2>Requisitos</h2>
      {education.requirements.length > 0 ? (
        <ul className="nc-tramite-list">
          {education.requirements.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p>Consúltalos en la fuente oficial.</p>
      )}
      <div className="nc-tramite-actions">
        <OfficialButton item={item} />
      </div>
      <Rows
        rows={[
          [sourceLabel(item), item.source.name],
          ["Verificado", education.verifiedOn && formatDay(education.verifiedOn)],
        ]}
      />
      <EducationNotice />
    </>
  );
}

export function SchoolDetails({ item, items }: { item: CityItem; items: CityItem[] }) {
  const school = schoolOf(item)!;
  const own = items.filter(({ education }) => education?.place?.slug === item.ref);
  return (
    <>
      <div className="nc-tramite-actions">
        <SchoolLinks item={item} />
      </div>
      <Rows
        rows={[
          ["Tipo", school.label],
          ["Dirección", school.address],
          ["Horario", school.hours],
          ["Verificado", school.verifiedOn && formatDay(school.verifiedOn)],
        ]}
      />
      {own.length > 0 && (
        <>
          <h2>Oportunidades</h2>
          <ul className="nc-tramite-links">
            {own.map((other) => (
              <li key={other.ref}>
                <ItemLink item={other} className="">
                  {other.title}
                </ItemLink>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Ubicación</h2>
      {item.point ? (
        <div className="nc-tour-map">
          <MapView
            points={[
              {
                key: item.ref,
                kind: "institution",
                title: item.title,
                point: item.point,
                mark: <SchoolMark />,
                label: school.label,
              },
            ]}
            selected={null}
            focus={{ point: item.point, zoom: 16 }}
            onSelect={() => undefined}
          />
        </div>
      ) : (
        <p>Ubicación no disponible.</p>
      )}
    </>
  );
}
