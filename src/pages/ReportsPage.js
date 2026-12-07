import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Grid, IconButton, Paper, Tooltip, Typography } from "@material-ui/core";
import RefreshIcon from "@material-ui/icons/Refresh";
import {
  Helmet,
  ProgressOrError,
  SelectInput,
  Table,
  useGraphqlQuery,
  useModulesManager,
  useTranslations,
} from "@openimis/fe-core";

import { APPRAISAL_ROUNDS_QUERY, LATEST_ROUND_QUERY, REPORT_QUERY } from "../actions";
import StatCard from "../components/StatCard";
import {
  APPRAISAL_MODULE_NAME,
  EMPTY_VALUE,
  REPORT_AWAITING,
  REPORT_CITY_COLUMNS,
  REPORT_DOCUMENTS,
  RIGHT_APPRAISAL_VIEW,
} from "../constants";
import useAppraisalStyles from "../styles";
import { isAppraisalConfigured } from "../util/configuration";
import { groupLabel, humanize } from "../util/appraisal";

function Section({ title, children, md = 6 }) {
  const classes = useAppraisalStyles();
  return (
    <Grid item xs={12} md={md} className={classes.item}>
      <Paper className={`${classes.paper} ${classes.fullHeight}`}>
        <Typography className={classes.title}>{title}</Typography>
        {children}
      </Paper>
    </Grid>
  );
}

function CountTable({ rows, label }) {
  return (
    <Table
      module={APPRAISAL_MODULE_NAME}
      headers={["emptyLabel", "report.count"]}
      items={rows}
      itemFormatters={[(row) => label(row.key), (row) => row.count]}
    />
  );
}

/** The desk appraisal report of a programme round (Operations Manual 8.12), opened on the latest round. */
function ReportsPage() {
  const classes = useAppraisalStyles();
  const modulesManager = useModulesManager();
  const { formatMessage, formatMessageWithValues } = useTranslations(APPRAISAL_MODULE_NAME, modulesManager);
  const rights = useSelector((state) => state.core?.user?.i_user?.rights ?? []);
  const allowed = rights.includes(RIGHT_APPRAISAL_VIEW) && isAppraisalConfigured(modulesManager);
  const latest = useGraphqlQuery(LATEST_ROUND_QUERY, {}, { skip: !allowed });
  const rounds = useGraphqlQuery(APPRAISAL_ROUNDS_QUERY, {}, { skip: !allowed }).data?.appraisalRounds || [];
  const [selection, setSelection] = useState({ programme: "", round: "" });

  useEffect(() => {
    // The configured round first, else the latest round with appraisals, as on the shortlist screen
    const choice = rounds.find((r) => r.configured) || latest.data?.appraisal?.edges?.[0]?.node;
    if (choice && !selection.programme) setSelection({ programme: choice.programme, round: choice.round });
  }, [latest.data, rounds.length]);

  const { isLoading, error, data, refetch } = useGraphqlQuery(
    REPORT_QUERY,
    { programme: selection.programme, round: selection.round || null },
    { skip: !allowed || !selection.programme, keepStale: true },
  );
  if (!allowed) return null;
  const report = data?.appraisalReport;
  const sum = (key) => (report?.byCity || []).reduce((total, city) => total + (city[key] || 0), 0);
  const awaiting = REPORT_AWAITING.map((key) => ({ key, count: report?.awaiting?.[key] ?? 0 }));
  const notGiven = (value) => humanize(value) || formatMessage("report.notGiven");

  return (
    <div className={classes.page}>
      <Helmet title={formatMessage("report.title")} />
      <Paper className={classes.paper}>
        <Grid container alignItems="center" justify="space-between" className={classes.tableTitle}>
          <Typography>{formatMessage("report.title")}</Typography>
          <Tooltip title={formatMessage("action.refresh")}>
            <IconButton size="small" onClick={refetch} disabled={!selection.programme}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Grid>
        <Grid container className={classes.item}>
          <Grid item xs={12} md={6} className={classes.item}>
            <SelectInput
              module={APPRAISAL_MODULE_NAME}
              label="shortlist.round"
              value={selection.programme && selection.round ? selection : null}
              options={rounds.map((option) => ({
                value: { programme: option.programme, round: option.round },
                label: formatMessageWithValues(option.configured ? "shortlist.roundCurrent" : "shortlist.roundOption", {
                  programme: option.programme,
                  round: option.round,
                  count: option.appraisals,
                }),
              }))}
              onChange={(value) => value && setSelection(value)}
            />
          </Grid>
        </Grid>
      </Paper>
      <ProgressOrError progress={isLoading && !report} error={error} />
      {!isLoading && selection.programme && !report && (
        <Typography variant="body2" className={`${classes.section} ${classes.muted}`}>
          {formatMessageWithValues("report.none", selection)}
        </Typography>
      )}
      {report && (
        <Grid container>
          <Grid item xs={12}>
            <Grid container className={classes.item}>
              <StatCard md={3} label={formatMessage("report.applications")} value={report.total} />
              <StatCard md={3} label={formatMessage("report.eligible")} value={sum("eligible")} />
              <StatCard md={3} label={formatMessage("report.shortlisted")} value={sum("shortlisted")} />
              <StatCard md={3} label={formatMessage("report.awaitingTotal")} value={report.appraisalsAwaiting} />
            </Grid>
          </Grid>
          <Section title={formatMessage("report.byGroup")} md={12}>
            <Table
              module={APPRAISAL_MODULE_NAME}
              headers={["report.city", "report.places", ...REPORT_CITY_COLUMNS.map((key) => `report.${key}`)]}
              items={report.byCity}
              itemFormatters={[
                (city) => groupLabel(city.city) || formatMessage("report.outsideCities"),
                (city) => city.places ?? EMPTY_VALUE,
                ...REPORT_CITY_COLUMNS.map((key) => (city) => city[key]),
              ]}
            />
          </Section>
          <Section title={formatMessage("report.byStatus")}>
            <CountTable rows={report.byStatus} label={(key) => formatMessage(`status.${key}`)} />
          </Section>
          <Section title={formatMessage("report.awaiting")}>
            <CountTable rows={awaiting} label={(key) => formatMessage(`report.awaitingItems.${key}`)} />
          </Section>
          <Section title={formatMessage("report.documents")}>
            <CountTable
              rows={REPORT_DOCUMENTS.map((key) => ({ key, count: report.documents?.[key] ?? 0 }))}
              label={(key) => formatMessage(`report.documentItems.${key}`)}
            />
          </Section>
          {report.breakdowns.map((breakdown) => (
            <Section key={breakdown.key} title={formatMessageWithValues("report.by", { label: breakdown.label })}>
              <CountTable rows={breakdown.counts} label={notGiven} />
            </Section>
          ))}
        </Grid>
      )}
    </div>
  );
}

export default ReportsPage;
