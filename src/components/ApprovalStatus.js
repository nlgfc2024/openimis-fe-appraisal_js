import React from "react";
import { useSelector } from "react-redux";
import { Button, Grid, Typography } from "@material-ui/core";
import {
  WarningBox,
  formatDateTimeFromISO,
  historyPush,
  useHistory,
  useModulesManager,
  useTranslations,
} from "@openimis/fe-core";
import { useIntl } from "react-intl";

import {
  APPRAISAL_MODULE_NAME,
  APPROVAL_FAILED,
  APPROVAL_PENDING,
  RIGHT_TASK_SEARCH,
  TASK_ROUTE_REF,
} from "../constants";
import useAppraisalStyles from "../styles";
import { refusalCode } from "../util/appraisal";

function ApprovalStatus({ approval, description }) {
  const classes = useAppraisalStyles();
  const modulesManager = useModulesManager();
  const history = useHistory();
  const intl = useIntl();
  const { formatMessage, formatMessageWithValues } = useTranslations(APPRAISAL_MODULE_NAME, modulesManager);
  const rights = useSelector((state) => state.core?.user?.i_user?.rights ?? []);
  if (!approval) return null;
  // The task screen is for task users; others only see that the change waits
  const canOpenTask = !!approval.taskId && rights.includes(RIGHT_TASK_SEARCH);
  // A failed approval keeps the backend's refusal, e.g. "appraisal.shortlist_changed: ..."; word it like the others
  const outcome = refusalCode(approval.outcome)
    ? formatMessage(`refusal.${refusalCode(approval.outcome)}`)
    : approval.outcome;
  const date = (value) => formatDateTimeFromISO(modulesManager, intl, value);
  const openTask = () => historyPush(modulesManager, history, TASK_ROUTE_REF, [approval.taskId]);

  if (approval.status === APPROVAL_PENDING) {
    return (
      <Grid container alignItems="center" className={classes.item}>
        <WarningBox
          xs={canOpenTask ? 9 : 12}
          title={formatMessageWithValues("approval.pending", {
            user: approval.requestedBy,
            date: date(approval.requestedAt),
          })}
          description={description || formatMessage("approval.pendingHelp")}
        />
        {canOpenTask && (
          <Grid item xs={3} className={classes.item}>
            <Button fullWidth color="primary" variant="outlined" onClick={openTask}>
              {formatMessage("action.openTask")}
            </Button>
          </Grid>
        )}
      </Grid>
    );
  }
  return (
    <Typography
      variant="body2"
      className={`${classes.section} ${approval.status === APPROVAL_FAILED ? classes.warning : classes.muted}`}
    >
      {formatMessageWithValues(`approval.${approval.status}`, {
        user: approval.decidedBy,
        date: date(approval.decidedAt),
        outcome,
      })}
    </Typography>
  );
}

export default ApprovalStatus;
