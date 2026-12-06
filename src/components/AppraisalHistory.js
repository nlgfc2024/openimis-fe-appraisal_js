import React from "react";
import { Typography } from "@material-ui/core";
import { Table, formatDateTimeFromISO, useModulesManager, useTranslations } from "@openimis/fe-core";
import { useIntl } from "react-intl";

import {
  APPRAISAL_MODULE_NAME,
  HISTORY_CODED_FIELDS,
  HISTORY_DOCUMENT_CODED_FIELDS,
  HISTORY_SUBJECT_APPRAISAL,
  HISTORY_SUBJECT_APPROVAL,
  HISTORY_SUBJECT_DOCUMENT_PREFIX,
  HISTORY_SUBJECT_RETURN,
} from "../constants";
import { describeChanges, humanize } from "../util/appraisal";

function AppraisalHistory({ history, items, documents }) {
  const modulesManager = useModulesManager();
  const intl = useIntl();
  const { formatMessage } = useTranslations(APPRAISAL_MODULE_NAME, modulesManager);
  const isDocument = (key) => !!key?.startsWith(HISTORY_SUBJECT_DOCUMENT_PREFIX);
  // A document's status is a document status (VERIFIED), the rest appraisal codes
  const named = (key) => (field, value) => {
    const group = (isDocument(key) ? HISTORY_DOCUMENT_CODED_FIELDS : HISTORY_CODED_FIELDS)[field];
    return group ? formatMessage(`${group}.${value}`) : value;
  };
  // fe-core reads a key with the module prefix first, then without; a field without a translation reads as words
  const fieldName = (field) => {
    const id = `historyField.${field}`;
    return intl.messages[`${APPRAISAL_MODULE_NAME}.${id}`] || intl.messages[id] ? formatMessage(id) : humanize(field);
  };
  const subject = (key) => {
    if (key === HISTORY_SUBJECT_APPRAISAL) return formatMessage("history.appraisal");
    if (key === HISTORY_SUBJECT_RETURN) return formatMessage("history.return");
    if (key === HISTORY_SUBJECT_APPROVAL) return formatMessage("history.approval");
    if (isDocument(key)) {
      const type = key.slice(HISTORY_SUBJECT_DOCUMENT_PREFIX.length);
      return (documents || []).find((doc) => doc.documentType === type)?.label || type;
    }
    return items.find((item) => item.key === key)?.label || key;
  };
  return (
    <Table
      module={APPRAISAL_MODULE_NAME}
      headers={["history.date", "history.user", "history.subject", "history.changes"]}
      items={history || []}
      itemFormatters={[
        (entry) => formatDateTimeFromISO(modulesManager, intl, entry.date),
        (entry) => entry.user,
        (entry) => subject(entry.subject),
        (entry) => {
          const changes = describeChanges(entry.changes, named(entry.subject), fieldName);
          if (!changes.length) return formatMessage("history.created");
          return changes.map((line) => (
            <Typography key={line} variant="caption" display="block">
              {line}
            </Typography>
          ));
        },
      ]}
    />
  );
}

export default AppraisalHistory;
