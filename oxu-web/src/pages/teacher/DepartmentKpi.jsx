import { useEffect, useState } from "react";
import { Award, Building2, FileText, Medal, TrendingUp } from "lucide-react";
import client from "../../api/client.js";
import PageHeader from "../../components/PageHeader.jsx";
export default function DepartmentKpi() {
  const [data, setData] = useState({ departments: [] }),
    [selected, setSelected] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    client
      .get("/teacher/all-department-kpi")
      .then((r) => {
        setData(r.data);
        setSelected(r.data.departments?.[0]?.id || "");
      })
      .catch((e) => setError(e.response?.data?.message || "KPI yuklanmadi"));
  }, []);
  const dep =
    data.departments.find((d) => String(d.id) === String(selected)) ||
    data.departments[0];
  const allTeachers = data.departments
    .flatMap((d) => d.teachers.map((t) => ({ ...t, department: d.name })))
    .sort((a, b) => b.score - a.score);
  return (
    <div className="department-kpi-page">
      <PageHeader
        eyebrow="Kafedra boshqaruvi"
        title="Kafedra KPI reytingi"
        subtitle="Barcha kafedralar, o‘qituvchilar o‘rni va ilmiy maqolalar bir joyda."
      />
      {error ? (
        <div className="form-error">{error}</div>
      ) : (
        <>
          <div className="department-kpi-filter">
            <label>
              <Building2 size={15} /> Kafedrani tanlang
              <select
                className="form-control"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · o‘rtacha {d.average}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="department-rank-grid">
            {data.departments.map((d, i) => (
              <button
                className={`department-rank-card ${String(d.id) === String(selected) ? "active" : ""}`}
                key={d.id}
                onClick={() => setSelected(d.id)}
              >
                <span>{i + 1}-o‘rin</span>
                <strong>{d.name}</strong>
                <b>{d.average}</b>
                <small>{d.teachers.length} nafar o‘qituvchi</small>
              </button>
            ))}
          </div>
          <div className="kpi-cards">
            <div className="kpi-card score">
              <Medal />
              <small>Tanlangan kafedra</small>
              <strong>{dep?.average || 0}</strong>
              <span>{dep?.name || "—"}</span>
            </div>
            <div className="kpi-card">
              <Award />
              <small>O‘qituvchilar</small>
              <strong>{dep?.teachers.length || 0}</strong>
              <span>reytingda</span>
            </div>
            <div className="kpi-card">
              <TrendingUp />
              <small>Yashil zona</small>
              <strong>
                {dep?.teachers.filter((t) => t.score >= 3.5).length || 0}
              </strong>
              <span>o‘qituvchi</span>
            </div>
          </div>
          <div className="kpi-quota-grid">{[['DGU', 'dgu'], ['Kitob', 'book'], ['Monografiya', 'monograph'], ['O‘quv qo‘llanma', 'teachingManual'], ['Mahalliy OAK', 'localArticle'], ['Xorijiy OAK', 'foreignArticle'], ['Xalqaro tezis', 'internationalThesis'], ['Mahalliy tezis', 'localThesis']].map(([label,key]) => <div className="kpi-quota-card" key={key}><small>{label}</small><strong>{dep?.quota?.[key]?.[0] || 0} / {dep?.quota?.[key]?.[1] || 0}</strong><span>{dep?.quota?.[key]?.[0] >= dep?.quota?.[key]?.[1] ? 'Bajarildi' : 'Jarayonda'}</span></div>)}<div className="kpi-quota-card contract"><small>Xo‘jalik shartnomasi</small><strong>{(dep?.quota?.contractAmount?.[0] || 0).toLocaleString('uz-UZ')} / {(dep?.quota?.contractAmount?.[1] || 10000000).toLocaleString('uz-UZ')} so‘m</strong><span>10 mln maqsad</span></div></div>
          <div className="card teacher-workload-card">
            <h3>
              <Award size={18} /> {dep?.name || "Kafedra"} o‘qituvchilari
              reytingi
            </h3>
            <div className="teacher-workload-table-wrap">
              <table className="teacher-workload-table">
                <thead>
                  <tr>
                    <th>O‘rin</th>
                    <th>F.I.Sh.</th>
                    <th>Fanlar</th>
                    <th>Darslar</th>
                    <th>Davomat</th>
                    <th>Maqolalar</th>
                    <th>KPI</th>
                  </tr>
                </thead>
                <tbody>
                  {(dep?.teachers || []).map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong className={t.rank === 1 ? "rank-gold" : ""}>
                          {t.rank}
                        </strong>
                      </td>
                      <td>
                        <strong>{t.fullName}</strong>
                        <small>{t.department}</small>
                      </td>
                      <td>{t.subjects}</td>
                      <td>{t.lessons}</td>
                      <td>
                        {t.present}/{t.present + t.absent}
                      </td>
                      <td>{t.documents?.length || 0}</td>
                      <td className="kpi-points">{t.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card teacher-workload-card">
            <h3>
              <FileText size={18} /> Tanlangan o‘qituvchi maqolalari va sanalari
            </h3>
            <div className="article-rank-list">
              {(dep?.teachers || []).flatMap((t) =>
                (t.documents || []).map((doc) => (
                  <div className="article-rank-row" key={doc._id}>
                    <span>{t.rank}-o‘rin</span>
                    <div>
                      <strong>{doc.title}</strong>
                      <small>
                        {t.fullName} · {doc.journal || "Jurnal ko‘rsatilmagan"}{" "}
                        · {new Date(doc.createdAt).toLocaleDateString("uz-UZ")}
                      </small>
                    </div>
                    <b>+{doc.awardedScore} ball</b>
                  </div>
                )),
              )}
              {!(dep?.teachers || []).some((t) => t.documents?.length) && (
                <p className="empty-day">Tasdiqlangan maqolalar yo‘q.</p>
              )}
            </div>
          </div>
          <div className="card teacher-workload-card">
            <h3>Universitet bo‘yicha o‘qituvchilar reytingi</h3>
            <div className="article-rank-list">
              {allTeachers.map((t, i) => (
                <div className="article-rank-row" key={t.id}>
                  <span>{i + 1}-o‘rin</span>
                  <div>
                    <strong>{t.fullName}</strong>
                    <small>{t.department}</small>
                  </div>
                  <b>{t.score} ball</b>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
