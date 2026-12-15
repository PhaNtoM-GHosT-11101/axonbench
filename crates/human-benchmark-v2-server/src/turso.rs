use serde::{Deserialize, Serialize};
use tracing::warn;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum HranaArg {
    Null,
    Integer { value: String },
    Float { value: f64 },
    Text { value: String },
}

impl HranaArg {
    pub fn text(s: impl Into<String>) -> Self {
        Self::Text { value: s.into() }
    }
    pub fn int(v: i64) -> Self {
        Self::Integer {
            value: v.to_string(),
        }
    }
    pub fn float(v: f64) -> Self {
        Self::Float { value: v }
    }
    pub fn opt_text(v: Option<&str>) -> Self {
        match v {
            Some(s) => Self::Text {
                value: s.to_string(),
            },
            None => Self::Null,
        }
    }
    pub fn opt_int(v: Option<i64>) -> Self {
        match v {
            Some(n) => Self::Integer {
                value: n.to_string(),
            },
            None => Self::Null,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct RemoteStmt {
    pub sql: String,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub args: Vec<HranaArg>,
}

impl RemoteStmt {
    pub fn new(sql: impl Into<String>, args: Vec<HranaArg>) -> Self {
        Self {
            sql: sql.into(),
            args,
        }
    }
}

#[derive(Serialize)]
struct PipelineRequest {
    requests: Vec<PipelineItem>,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum PipelineItem {
    Execute { stmt: RemoteStmt },
    Close,
}

#[derive(Deserialize)]
struct PipelineResponse {
    results: Vec<PipelineResult>,
}

#[derive(Deserialize)]
struct PipelineResult {
    #[serde(rename = "type")]
    kind: String,
    response: Option<ExecuteResponse>,
    error: Option<PipelineError>,
}

#[derive(Deserialize)]
struct ExecuteResponse {
    #[serde(rename = "type")]
    op_type: Option<String>,
    result: Option<QueryResult>,
}

#[derive(Deserialize)]
struct PipelineError {
    message: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct QueryResult {
    pub rows: Vec<Vec<HranaCell>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct HranaCell {
    #[serde(rename = "type")]
    pub kind: String,
    pub value: Option<serde_json::Value>,
}

impl HranaCell {
    pub fn as_str(&self) -> Option<String> {
        if self.kind == "null" {
            return None;
        }
        self.value.as_ref().and_then(|v| match v {
            serde_json::Value::String(s) => Some(s.clone()),
            serde_json::Value::Number(n) => Some(n.to_string()),
            _ => None,
        })
    }

    pub fn as_i64(&self) -> Option<i64> {
        if self.kind == "null" {
            return None;
        }
        self.value.as_ref().and_then(|v| match v {
            serde_json::Value::Number(n) => n.as_i64(),
            serde_json::Value::String(s) => s.parse::<i64>().ok(),
            _ => None,
        })
    }

    pub fn as_f64(&self) -> Option<f64> {
        if self.kind == "null" {
            return None;
        }
        self.value.as_ref().and_then(|v| match v {
            serde_json::Value::Number(n) => n.as_f64(),
            serde_json::Value::String(s) => s.parse::<f64>().ok(),
            _ => None,
        })
    }
}

#[derive(Clone)]
pub struct TursoClient {
    pipeline_url: String,
    auth_token: String,
    http: reqwest::Client,
}

impl TursoClient {
    pub fn from_raw(raw_url: &str, token: &str) -> Option<Self> {
        let trimmed = raw_url.trim().trim_end_matches('/');
        let tok = token.trim();
        if trimmed.is_empty() || tok.is_empty() {
            return None;
        }
        let http_base = if let Some(rest) = trimmed.strip_prefix("libsql://") {
            format!("https://{rest}")
        } else {
            trimmed.to_string()
        };
        let pipeline_url = format!("{http_base}/v2/pipeline");
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(10))
            .build()
            .ok()?;

        Some(Self {
            pipeline_url,
            auth_token: tok.to_string(),
            http,
        })
    }

    pub async fn execute_batch(&self, stmts: Vec<RemoteStmt>) -> Result<Vec<Option<QueryResult>>, String> {
        if stmts.is_empty() {
            return Ok(Vec::new());
        }
        let mut requests: Vec<PipelineItem> = stmts
            .into_iter()
            .map(|stmt| PipelineItem::Execute { stmt })
            .collect();
        requests.push(PipelineItem::Close);

        let resp = self
            .http
            .post(&self.pipeline_url)
            .bearer_auth(&self.auth_token)
            .json(&PipelineRequest { requests })
            .send()
            .await
            .map_err(|e| format!("Turso network error: {e}"))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let txt = resp.text().await.unwrap_or_default();
            return Err(format!("Turso HTTP {status}: {txt}"));
        }

        let parsed: PipelineResponse = resp
            .json()
            .await
            .map_err(|e| format!("Turso response parse error: {e}"))?;

        let mut out = Vec::new();
        for res in parsed.results {
            if res.kind == "error" {
                let msg = res
                    .error
                    .map(|e| e.message)
                    .unwrap_or_else(|| "Unknown Turso SQL error".to_string());
                return Err(msg);
            }
            if let Some(exec) = res.response
                && exec.op_type.as_deref() != Some("close")
            {
                out.push(exec.result);
            }
        }
        Ok(out)
    }

    pub async fn query_one(&self, sql: &str, args: Vec<HranaArg>) -> Result<QueryResult, String> {
        let list = self.execute_batch(vec![RemoteStmt::new(sql, args)]).await?;
        list.into_iter()
            .next()
            .flatten()
            .ok_or_else(|| "Missing Turso query result".to_string())
    }

    pub async fn execute_ignore_alter(&self, sql: &str) {
        if let Err(e) = self.execute_batch(vec![RemoteStmt::new(sql, Vec::new())]).await
            && !e.to_ascii_lowercase().contains("duplicate column")
        {
            warn!("Turso schema check warning for `{sql}`: {e}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_pipeline_execute_followed_by_close() {
        let sample = r#"{
            "results": [
                {"type":"ok","response":{"type":"execute","result":{"cols":[{"name":"ok"}],"rows":[[{"type":"integer","value":"1"}]]}}},
                {"type":"ok","response":{"type":"close"}}
            ]
        }"#;
        let parsed: PipelineResponse = serde_json::from_str(sample).expect("valid pipeline json");
        let results: Vec<Option<QueryResult>> = parsed
            .results
            .into_iter()
            .filter_map(|r| r.response)
            .filter(|e| e.op_type.as_deref() != Some("close"))
            .map(|e| e.result)
            .collect();
        assert_eq!(results.len(), 1);
        let qr = results[0].as_ref().expect("query result");
        assert_eq!(qr.rows[0][0].as_i64(), Some(1));
    }
}
