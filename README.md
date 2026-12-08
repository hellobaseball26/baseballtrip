# ⚾ 야구장 원정기

**원정 야구팬을 위한 맞춤형 관광정보 추천 서비스**

야구 원정 관람객이 구장 주변의 관광지를 탐색하고, 여행 조건에 맞는 코스를 구성하며, 경기 취소 시에도 대체 일정을 계획할 수 있도록 지원하는 데이터베이스 설계 프로젝트입니다.

## 프로젝트 자료

**[📁 과제 산출물 전체 보기](./Project/README.md)**

| 구분 | 바로가기 |
| --- | --- |
| 프로젝트 주제, 배경, 목표, 요구사항 | [01. 프로젝트 기획안](./Project/01.%20%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8%20%EA%B8%B0%ED%9A%8D%EC%95%88/) |
| TourAPI 수집 코드, CSV, 데이터 정제 과정 | [02. 데이터 수집 및 가공](./Project/02.%20%EB%8D%B0%EC%9D%B4%ED%84%B0%20%EC%88%98%EC%A7%91%20%EB%B0%8F%20%EA%B0%80%EA%B3%B5/) |
| ERD, 테이블 정의서, 관계 및 키 설계 | [03. ERD 및 테이블 정의서](./Project/03.%20ERD%20%EB%B0%8F%20%ED%85%8C%EC%9D%B4%EB%B8%94%20%EC%A0%95%EC%9D%98%EC%84%9C/) |
| 테이블 생성·삽입 SQL과 핵심 질문별 질의문 | [04. SQL 질의문](./Project/04.%20SQL%20%EC%A7%88%EC%9D%98%EB%AC%B8/) |
| 최종 과제 보고서 | [05. 최종 보고서](./Project/05.%20%EC%B5%9C%EC%A2%85%20%EB%B3%B4%EA%B3%A0%EC%84%9C/) |
| 최종 발표용 PPT 및 PDF | [06. 최종 발표자료](./Project/06.%20%EC%B5%9C%EC%A2%85%20%EB%B0%9C%ED%91%9C%EC%9E%90%EB%A3%8C/) |

## 주요 서비스 기능

- 이용자 정보 및 응원 구단 등록
- 당일치기·숙박 여행 선택 및 조건 설정
- 구장 주변 관광지 검색 및 여행 코스 추천
- 경기 취소 상황에 맞춘 대체 코스 추천
- 여행 일정 저장, 조회, 수정 및 삭제

## 서비스 구성

- 데이터 수집: 한국관광공사 TourAPI
- 데이터베이스: TiDB Cloud (MySQL 호환 SQL)
- 웹 애플리케이션: Google AI Studio, React, TypeScript, Express

```text
이용자 ↔ 웹 화면 (React) ↔ 서버 API (Express) ↔ TiDB Cloud
```

## 주요 구현 코드

| 파일 | 역할 |
| --- | --- |
| [server/tidb.ts](./server/tidb.ts) | DB 연결, SQL 실행, 관광지 추천 및 여행 일정 관리 |
| [server.ts](./server.ts) | API 요청과 응답 처리 |
| [src/context/TripContext.tsx](./src/context/TripContext.tsx) | 이용자 입력 조건 관리 및 API 요청 |
| [src/pages](./src/pages/) | 서비스 화면 |

> 과제 자료는 Project 폴더에서 관리합니다. 아직 업로드되지 않은 자료의 분류 폴더는 비어 있을 수 있습니다.
